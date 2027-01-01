"""كل فرق الزلفي في مسابقات الاتحاد السعودي، والحكام الذين أداروا مبارياته: assets/ext/teams.json وreferees.json.
الترتيب محسوب من نتائج المجموعة التي يلعب فيها الفريق (نقاط، ثم فارق الأهداف، ثم المسجل).
مسابقات الزلفي تُفحص كل 3 ساعات، وكل المسابقات مرة في اليوم لالتقاط أي مشاركة جديدة."""
import hashlib
import html
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor

ZULFI = "الزلفي"
ROLES = {"referee": "main", "ar1": "line", "ar2": "line", "fourth_official": "fourth", "var": "var", "avar": "avar"}
EVERY, FULL = 3 * 3600, 24 * 3600


def tidy(t):
    return re.sub(r"\s+", " ", html.unescape(str(t or ""))).strip()


def club(side):
    """اسم النادي بلا لاحقة الفئة: «الصقر - تحت11 أ» = «الصقر»، والفريق الثاني يبقى حرفه."""
    name = tidy((side or {}).get("name_ar"))
    m = re.fullmatch(r"(.+?)\s*-\s*تحت\s*\d+\s*(\S*)", name)
    return (m.group(1) + (f" ({m.group(2)})" if m.group(2) not in ("", "أ") else "")) if m else name


def club_en(side):
    return re.sub(r"\s*-\s*(?:U-?|تحت)\s*\d+.*$", "", " " + tidy((side or {}).get("name_en")), flags=re.I).strip()


def team_id(comp):
    name = comp["name_ar"]
    age = re.search(r"(?:تحت|دون)\s*(\d+)", name)
    kind = "w" if comp.get("gender") == "female" else "s" if "صالات" in name else "b" if "شاطئية" in name else "e" if "لكتروني" in name else "f"
    return kind + (age.group(1) if age else "1")


def records(api, code, fetch_text):
    rows, page = [], 1
    while page <= 12:
        # الرمز يحتوي / مشفّرة، فتُشفّر مرة ثانية حتى لا تكسر الرابط
        d = json.loads(fetch_text(f"{api}/competitions/{code.replace('%2F', '%252F')}/matches?page={page}&limit=500&scope=all")).get("data") or {}
        rows += d.get("records") or []
        if page >= (d.get("last_page") or 1):
            break
        page += 1
    return rows


def game(r):
    at = str(r.get("played_at") or "")
    return {k: v for k, v in {
        "id": r.get("source_id"), "d": at[:10], "t": "" if at[11:16] in ("", "00:00") else at[11:16], "h": club(r.get("home")), "a": club(r.get("away")),
        "hs": r.get("goal_home") if r["status"] == "previous" else None, "as": r.get("goal_away") if r["status"] == "previous" else None,
        "done": 1 if r["status"] == "previous" else None, "r": tidy(r.get("round_ar")), "st": tidy(r.get("stadium_ar")), "pen": r.get("penalty_label")}.items() if v not in (None, "")}


def table(rows):
    """جدول مجموعة الزلفي: كل من يلعب معه في الجولات العادية مباشرة أو عن طريق غيره."""
    league = [r for r in rows if tidy(r.get("round_ar")).startswith("الجولة") and r.get("home") and r.get("away")]
    near = {}
    for r in league:
        h, a = club(r["home"]), club(r["away"])
        near.setdefault(h, set()).add(a)
        near.setdefault(a, set()).add(h)
    if ZULFI not in near:
        return []
    group, todo = {ZULFI}, [ZULFI]
    while todo:
        new = near[todo.pop()] - group
        group |= new
        todo += new
    T = {c: {"c": c, "p": 0, "w": 0, "d": 0, "l": 0, "gf": 0, "ga": 0, "pts": 0} for c in group}
    for r in league:
        h, a, x, y = club(r["home"]), club(r["away"]), r.get("goal_home"), r.get("goal_away")
        if h not in group or r["status"] != "previous" or x is None or y is None:
            continue
        for c, f, g in ((h, x, y), (a, y, x)):
            t = T[c]
            t["p"] += 1
            t["gf"] += f
            t["ga"] += g
            t["w" if f > g else "d" if f == g else "l"] += 1
            t["pts"] += 3 if f > g else f == g
    return sorted(T.values(), key=lambda t: (-t["pts"], t["ga"] - t["gf"], -t["gf"], t["c"]))


def crest(url, folder, fetch_image):
    from league_people import small
    name = "s-" + hashlib.sha1(url.encode()).hexdigest()[:12] + ".webp"
    if not (folder / name).exists():
        (folder / name).write_bytes(small(fetch_image(url)[0]))
    return "./assets/ext/" + name


def update_teams(folder, api, fetch_text, fetch_image, logos, force=False):
    path, now = folder / "teams.json", int(time.time())
    try:
        old = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        old = {}
    if not force and now - old.get("at", 0) < EVERY:
        return
    comps = json.loads(fetch_text(f"{api}/competitions?limit=100"))["data"]["records"]
    full = force or now - old.get("full", 0) >= FULL
    want = [c for c in comps if full or c["code"] in old.get("codes", [])]
    with ThreadPoolExecutor(4) as pool:
        got = list(zip(want, pool.map(lambda c: records(api, c["code"], fetch_text), want)))  # أي فشل يلغي التحديث ويبقى المحفوظ
    teams, codes, pics, names, refs = {}, [], {}, {}, {}
    for c, rows in got:
        mine = [r for r in rows if ZULFI in (club(r.get("home")), club(r.get("away")))]
        if not mine:
            continue
        codes.append(c["code"])
        games, tid = sorted((game(r) for r in mine), key=lambda g: (g["d"], g.get("t", ""), g["id"] or 0)), team_id(c)
        comp = {"name": tidy(c["name_ar"]), "en": tidy(c["name_en"]), "cup": c.get("type_ar") == "كأس", "games": games, "table": [] if c.get("type_ar") == "كأس" else table(rows)}
        teams.setdefault(tid, []).append(comp)
        shown = {t["c"] for t in comp["table"]} | {g[s] for g in games for s in "ha"}
        for r in rows:
            for s in ("home", "away"):
                n = club(r.get(s))
                if n in shown:
                    names.setdefault(n, club_en(r[s]))
                    if (r[s] or {}).get("logo"):
                        pics.setdefault(n, r[s]["logo"])
        for r in mine:
            if r["status"] != "previous" or r.get("goal_home") is None:
                continue
            g = game(r)
            for o in r.get("officials") or []:
                name = tidy(o.get("media_name_ar")) or tidy(o.get("media_name_en"))
                if o["position_code"] in ROLES and name and o.get("referee_id"):
                    f = refs.setdefault(str(o["referee_id"]), {"name": name, "en": tidy(o.get("media_name_en")).title(), "nat": tidy(o.get("nationality_ar")), "natEn": tidy(o.get("nationality_en")), "games": []})
                    f["games"].append({**{k: g[k] for k in ("id", "d", "h", "a", "hs", "as", "r", "pen") if k in g}, "team": tid, "comp": tidy(c["name_ar"]), "compEn": tidy(c["name_en"]), "as_": ROLES[o["position_code"]]})
    if not teams:
        raise ValueError("ما فيه مباريات للزلفي في المصدر")
    saved, clubs = old.get("clubs") or {}, {}
    for n, url in pics.items():
        logo = logos.get(n) or (saved.get(n) or {}).get("logo")
        try:
            logo = logo or crest(url, folder, fetch_image)
        except Exception:
            logo = ""
        clubs[n] = {k: v for k, v in (("en", names.get(n)), ("logo", logo)) if v}
    for comps_ in teams.values():
        comps_.sort(key=lambda c: c["cup"])
    for f in refs.values():
        f["games"].sort(key=lambda g: g["d"], reverse=True)
    write = lambda p, d: p.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    write(path, {"at": now, "full": now if full else old.get("full", 0), "season": tidy(comps[0]["season"]["year"]).replace("-", "/"), "codes": codes, "teams": teams, "clubs": clubs})
    season = tidy(comps[0]["season"]["year"]).replace("-", "/")
    keep_old_seasons(folder / "referees.json", refs, season)
    write(folder / "referees.json", {"refs": refs})
    print(f"[OK] فرق الزلفي: {len(teams)} فئة، والحكام: {len(refs)}")


def keep_old_seasons(path, refs, season):
    """المصدر يعطي الموسم الحالي فقط، فمباريات المواسم السابقة تبقى من ملفنا."""
    try:
        old = json.loads(path.read_text(encoding="utf-8"))["refs"]
    except (OSError, ValueError, KeyError):
        return
    start = season[:4] + "-07-01"
    plain = lambda n: re.sub("[أإآ]", "ا", n).replace("ى", "ي").replace("ة", "ه")
    first = {plain(r["name"]): rid for rid, r in refs.items() if any(g["team"] == "f1" for g in r["games"])}
    for rid, r in old.items():
        if rid.startswith("r-"):  # حكم أخذناه من إعلانات الاتحاد بلا رقم: نضمه لرقمه أول ما يدير مباراة للفريق الأول
            rid = first.get(plain(r["name"]), rid)
        past = [g for g in r["games"] if g["d"] < start]
        if past:
            refs.setdefault(rid, {**r, "games": []})["games"] += past


def safe_update(*args, **kw):
    try:
        update_teams(*args, **kw)
    except Exception as exc:
        print(f"[WARN] تعذر تحديث فئات الزلفي والحكام: {exc!r}", file=sys.stderr)
