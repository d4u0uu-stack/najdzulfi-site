#!/usr/bin/env python3
"""المزامنة الليلية لملف data.json.

المصدر الأساسي صفحة الفريق (__NEXT_DATA__)، والاحتياطي Cloudflare Worker.
القواعد:
  * لا يُحذف أي صف نتيجة أو لاعب، ولا تُمسح matchStats / matchLineups المحفوظة.
  * مواعيد المباريات القادمة من موقع الاتحاد السعودي (الموسم كامل)، وإن تعذر تبقى المحفوظة.
  * الأسماء العربية والشعارات والملاعب المحفوظة لها الأولوية.
  * إذا فشل المصدران يخرج السكربت بخطأ حتى يظهر التشغيل فاشلاً في GitHub.

الاستخدام: python3 scripts/sync_fotmob.py [--full | --after-match]
  --full        : يعيد محاولة جلب تفاصيل كل المباريات الناقصة، لا الحديثة فقط.
  --after-match : يخرج فوراً إلا إذا انتهت مباراة ولم تُسجَّل بعد (للتشغيل المتكرر يوم المباراة).
"""

import base64
import copy
import gzip
import hashlib
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from tiktok_clips import pull_clips  # noqa: E402
from names_ar import known_words, transliterate, update_names  # noqa: E402
from league_clubs import update_clubs
from league_goals import update_goals
from league_extra import update_coach_seasons, update_league  # noqa: E402
from club_teams import safe_update
from league_people import small_squad_photos, update_people  # noqa: E402
from player_career import fill_careers  # noqa: E402
from ratings import match_ratings  # noqa: E402
from match_details import (  # noqa: E402
    extract_half_stats, extract_match_events, extract_match_lineups, extract_match_stats, extract_next_data,
    extract_player_stats)

TEAM_ID = 1699506
SEASON = "2026/27"
SEASON_LONG = "2026/2027"
ZULFI = "الزلفي"
ORIGIN = "https://www.fotmob.com"
TEAM_URL = f"{ORIGIN}/ar/teams/{TEAM_ID}/overview/al-zulfi"
WORKER_URL = "https://najdzulfi-live-sync.d4u0uu.workers.dev"
DATA_PATH = Path(__file__).resolve().parent.parent / "data.json"
SAFF_API = "https://saff-ti.com/SAFF-Backend/public/api/v1"
SAFF_LEAGUE = "دوري الدرجة الأولى للمحترفين"
KSA = timezone(timedelta(hours=3))

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/json;q=0.9,*/*;q=0.8",
    "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
    "Accept-Encoding": "gzip, identity",
}

CLUB_AR = {
    "Al-Ula FC": "العلا", "Al Jabalain": "الجبلين", "Al-Zulfi": ZULFI,
    "Al Anwar": "الأنوار", "Al-Wehda": "الوحدة", "Al Najma": "النجمة",
    "Damac FC": "ضمك", "Al-Orobah FC": "العروبة", "Al-Raed": "الرائد",
    "Al-Adalah": "العدالة", "Al Taee": "الطائي", "Al-Saqer FC": "الصقر",
    "Al Akhdoud": "الأخدود", "Al Jeel": "الجيل", "Al-Jandal": "الجندل",
    "Hajer": "هجر", "Jeddah": "جدة", "Al Bukayriyah": "البكيرية",
    "Al Riyadh": "الرياض",
}
CLUB_EN = {ar: en for en, ar in CLUB_AR.items()}

MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو",
             "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]

# فئة المصدر -> (الحقل في بيانات اللاعب، دالة التحويل)
DIRECT_STATS = {
    "goals": ("goals", int),
    "goal_assist": ("assists", int),
    "mins_played": ("minutes", int),
    "clean_sheet": ("cleanSheets", int),
    "yellow_card": ("yellowCards", int),
    "red_card": ("redCards", int),
    "rating": ("rating", lambda v: f"{float(v):.2f}"),
}


# إحصائيات الأقل فيها أفضل
LOWER_IS_BETTER = {"goals_conceded", "fouls", "yellow_card", "red_card", "penalty_conceded",
                   "error_lead_to_shot", "big_chance_missed"}


# ---------------------------------------------------------------- أدوات عامة
def fetch_text(url, retries=2):
    for attempt in range(retries + 1):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=25) as resp:
                raw = resp.read()
            if raw[:2] == b"\x1f\x8b":
                raw = gzip.decompress(raw)
            return raw.decode("utf-8")
        except Exception:
            if attempt == retries:
                raise
            time.sleep(1.5 * (attempt + 1))


def parse_utc(text):
    return datetime.fromisoformat(str(text).replace("Z", "+00:00"))


def ar_date(dt):
    return f"{dt.day} {MONTHS_AR[dt.month - 1]} {dt.year}"


def ar_time(dt):
    return f"الساعة {dt.strftime('%I:%M')} {'م' if dt.hour >= 12 else 'ص'} بتوقيت السعودية"


def parse_ar_date(text):
    m = re.search(r"(\d{1,2})\s+(\S+)\s+(\d{4})", str(text or ""))
    if not m or m.group(2) not in MONTHS_AR:
        return None
    return date(int(m.group(3)), MONTHS_AR.index(m.group(2)) + 1, int(m.group(1)))


def opponent(row):
    return row["home"] if row["away"] == ZULFI else row["away"]


# ------------------------------------------------------------- قراءة المصدر
def make_match(mid, page, home, away, hs, as_, utc, finished, postponed=False):
    return {
        "id": mid, "page": str(page or "").split("#")[0],
        "home": CLUB_AR.get(home, home), "away": CLUB_AR.get(away, away),
        "hs": hs, "as": as_, "ko": parse_utc(utc).astimezone(KSA),
        "finished": finished, "postponed": postponed,
    }


def load_from_team_page():
    # شبكة المصدر تحفظ صفحة الفريق ساعة، فنطلب نسخة حديثة (كل 5 دقائق بالكثير)
    nd = extract_next_data(fetch_text(f"{TEAM_URL}?t={int(time.time() // 300)}"))
    fallback = nd["props"]["pageProps"]["fallback"]
    team = fallback[next(k for k in fallback if k.startswith("team-"))]
    block = team["table"][0]
    form = block.get("teamForm") or {}
    # {id: [opponentId, opponentName, matchId, home, away, utc]}
    upcoming = block.get("nextOpponent") or {}
    standings = []
    for i, r in enumerate(block["data"]["table"]["all"]):
        gf, ga = (int(x) for x in re.findall(r"\d+", r["scoresStr"])[:2])
        standings.append({
            "pos": int(r.get("idx") or i + 1), "clubEn": r["name"], "id": r["id"],
            "p": r["played"], "w": r["wins"], "d": r["draws"], "l": r["losses"],
            "gf": gf, "ga": ga, "gd": r["goalConDiff"], "pts": r["pts"],
            "form": [x["resultString"] for x in (form.get(str(r["id"])) or [])[-5:]
                     if x.get("resultString") in ("W", "D", "L")],
            "nextEn": (upcoming.get(str(r["id"])) or [None, None])[1],
        })
    matches = []
    for f in team["fixtures"]["allFixtures"]["fixtures"]:
        st = f["status"]
        cancelled = bool(st.get("cancelled"))
        matches.append(make_match(
            f["id"], f.get("pageUrl"), f["home"]["name"], f["away"]["name"],
            f["home"].get("score"), f["away"].get("score"), st["utcTime"],
            bool(st.get("finished")) and not cancelled, cancelled))
    return {"standings": standings, "matches": matches,
            "coaches": (team.get("overview") or {}).get("coachHistory") or [],
            "categories": (team.get("stats") or {}).get("players") or [],
            "team_categories": (team.get("stats") or {}).get("teams") or [],
            "squad": (team.get("squad") or {}).get("squad") or []}


def load_from_worker():
    s = json.loads(fetch_text(f"{WORKER_URL}/api/stats"))
    age_h = (time.time() * 1000 - s["updatedAtMs"]) / 3600000
    if age_h > 48:
        raise RuntimeError(f"بيانات الـ Worker قديمة ({age_h:.0f} ساعة)")
    standings = [{**{k: r[k] for k in ("pos", "clubEn", "p", "w", "d", "l", "gf", "ga", "gd", "pts", "form")},
                  "id": r["teamId"]} for r in s["standings"]]
    matches = []
    for f in s["finishedMatches"]:
        score = re.findall(r"\d+", f["score"])
        if len(score) >= 2:
            matches.append(make_match(f["id"], f["pageUrl"], f["home"], f["away"],
                                      int(score[0]), int(score[1]), f["utcTime"], True))
    n = s.get("nextMatch")
    if n:
        matches.append(make_match(n["id"], n["pageUrl"], n["home"], n["away"], None, None, n["utcTime"], False))
    return {"standings": standings, "matches": matches, "categories": []}


def federation_records():
    """كل مباريات الدوري (18 نادياً) من جدول الاتحاد السعودي. يرجع [] إذا تعذر."""
    if federation_records.rows is None:
        federation_records.rows = []
        comps = json.loads(fetch_text(f"{SAFF_API}/competitions?limit=100"))["data"]["records"]
        comp = next(c for c in comps if c["name_ar"].strip() == SAFF_LEAGUE and c.get("gender") == "male"
                    and c["season"]["year"] == SEASON_LONG.replace("/", "-"))
        rows = json.loads(fetch_text(f"{SAFF_API}/competitions/{comp['code']}/matches?page=1&limit=500&scope=all"))
        federation_records.rows = rows["data"]["records"]
    return federation_records.rows


federation_records.rows = None


def load_federation_fixtures():
    """مباريات الزلفي التي لم تُلعب من جدول الاتحاد السعودي. يرجع [] إذا تعذر."""
    try:
        out = []
        for r in federation_records():
            home, away = r["home"]["name_ar"].strip(), r["away"]["name_ar"].strip()
            if ZULFI not in (home, away) or r["status"] != "upcoming" or not r.get("played_at"):
                continue
            m = make_match(f"saff-{r['source_id']}", "", home, away, None, None, r["played_at"] + "+03:00", False)
            out.append({**m, "round": r["round"]})
        print(f"[OK] جدول الاتحاد السعودي: {len(out)} مباراة قادمة")
        return out
    except Exception as exc:
        print(f"[WARN] تعذر جدول الاتحاد السعودي: {exc!r}", file=sys.stderr)
        return []


def use_federation_dates(matches, federation):
    """موعد الاتحاد يحل محل موعد المصدر الآخر لنفس المباراة، والبقية تبقى (الكأس مثلاً)."""
    done = {(m["home"], m["away"]) for m in matches if m["finished"]}
    fed = [m for m in federation if (m["home"], m["away"]) not in done]
    pairs = {(m["home"], m["away"]) for m in fed}
    # رقم المباراة في المصدر يبقى معها، ويحتاجه التقاط الأرقام وقت اللعب
    ids = {(m["home"], m["away"]): m["id"] for m in matches if not m["finished"]}
    return ([m for m in matches if m["finished"] or (m["home"], m["away"]) not in pairs]
            + [{**m, "fm": ids.get((m["home"], m["away"]))} for m in fed])


def load_source():
    for label, loader in (("صفحة الفريق", load_from_team_page), ("Worker الاحتياطي", load_from_worker)):
        try:
            src = loader()
            if len(src["standings"]) < 10 or not src["matches"]:
                raise RuntimeError("بيانات ناقصة")
            print(f"[OK] المصدر: {label}")
            return src
        except Exception as exc:
            print(f"[WARN] تعذر {label}: {exc!r}", file=sys.stderr)
    return None


# ------------------------------------------------------------------- الدمج
def build_logos(data):
    logos = {}
    for rows in [data.get("standings") or [], *(data.get("standingsBySeason") or {}).values()]:
        for r in rows:
            if r.get("logo"):
                logos.setdefault(r.get("club"), r["logo"])
    for r in (data.get("results") or []) + (data.get("fixtures") or []):
        for side in ("home", "away"):
            if r.get(side + "Logo"):
                logos.setdefault(r[side], r[side + "Logo"])
    return logos


def merge_standings(data, rows, logos):
    out = []
    for r in rows:
        club = CLUB_AR.get(r["clubEn"])
        if not club:
            print(f"[WARN] نادٍ بلا اسم عربي: {r['clubEn']}", file=sys.stderr)
            club = r["clubEn"]
        out.append({
            "pos": r["pos"], "club": club,
            "logo": logos.get(club) or f"https://images.fotmob.com/image_resources/logo/teamlogo/{r['id']}.png",
            "isZulfi": club == ZULFI,
            **{k: r[k] for k in ("p", "w", "d", "l", "gf", "ga", "gd", "pts", "form")},
            "clubEn": r["clubEn"],
        })
    by_club = {r["club"]: r for r in out}
    previous = {r.get("club"): r for r in data.get("standings") or []}
    for src, row in zip(rows, out):
        if "nextEn" in src:
            nxt = CLUB_AR.get(src["nextEn"], src["nextEn"])
            if nxt:
                row["next"] = {"club": nxt, "logo": (by_club.get(nxt) or {}).get("logo") or logos.get(nxt, "")}
        elif (previous.get(row["club"]) or {}).get("p") == row["p"] and previous[row["club"]].get("next"):
            row["next"] = previous[row["club"]]["next"]  # المصدر الاحتياطي لا يوفرها
    data["standings"] = out
    data.setdefault("standingsBySeason", {})[SEASON] = copy.deepcopy(out)


def find_row(rows, m, max_days=3):
    """نفس طرفي المباراة ونفس الأرض وبتاريخ متقارب."""
    best, best_diff = None, max_days + 1
    for r in rows:
        if r.get("fotmobId") == m["id"]:
            return r
        if (r["home"] == ZULFI) != (m["home"] == ZULFI):
            continue
        d = parse_ar_date(r.get("date"))
        if not d:
            continue
        # اسم الخصم قد يأتي بلا ترجمة، فيكفي عندها تطابق التاريخ (الفريق لا يلعب مباراتين في يوم)
        diff = abs((d - m["ko"].date()).days)
        if opponent(r) != opponent(m) and diff > 0:
            continue
        if diff < best_diff:
            best, best_diff = r, diff
    return best


def merge_results(data, matches, logos):
    results, fixtures = data.setdefault("results", []), data.get("fixtures") or []
    for m in (x for x in matches if x["finished"]):
        row = find_row(results, m)
        if row is None:
            fx = next((f for f in fixtures if f["home"] == m["home"] and f["away"] == m["away"]), {})
            row = {
                "id": re.sub(r"^m365-", "r365-", str(fx.get("id") or f"fm-{m['id']}")),
                "home": m["home"], "away": m["away"],
                "homeLogo": fx.get("homeLogo") or logos.get(m["home"], ""),
                "awayLogo": fx.get("awayLogo") or logos.get(m["away"], ""),
                "stadium": fx.get("stadium") or "دوري الدرجة الأولى السعودي",
                "awayBadge": opponent(m)[:3],
            }
            results.append(row)
            print(f"[OK] نتيجة جديدة: {m['home']} {m['hs']}-{m['as']} {m['away']}")
        row["fotmobId"] = m["id"]
        row["hs"], row["as"] = m["hs"], m["as"]
        row["date"] = ar_date(m["ko"])
        row["month"] = f"{MONTHS_AR[m['ko'].month - 1]} {m['ko'].year}"
    results.sort(key=lambda r: parse_ar_date(r.get("date")) or date.min, reverse=True)
    if results:
        r = results[0]
        data["lastResult"] = {
            "id": r["id"], "home": r["home"], "away": r["away"],
            "homeScore": r["hs"], "awayScore": r["as"], "dateText": r["date"],
            "stadium": r["stadium"], "homeLogo": r["homeLogo"], "awayLogo": r["awayLogo"],
        }


def merge_fixtures(data, matches, logos):
    old, now = data.get("fixtures") or [], datetime.now(KSA)
    finished_pairs = {(m["home"], m["away"]) for m in matches if m["finished"]}
    out, seen = [], set()
    for m in (x for x in matches if not x["finished"]):
        pair = (m["home"], m["away"])
        row = dict(next((f for f in old if (f["home"], f["away"]) == pair), None) or {
            "id": m["id"] if str(m["id"]).startswith("saff-") else f"fm-{m['id']}", "home": m["home"], "away": m["away"],
            "homeLogo": logos.get(m["home"], ""), "awayLogo": logos.get(m["away"], ""),
            "stadium": "دوري الدرجة الأولى السعودي", "awayBadge": opponent(m)[:3],
        })
        row["month"] = f"{MONTHS_AR[m['ko'].month - 1]} {m['ko'].year}"
        row["date"] = ar_date(m["ko"]) + (" (مؤجلة)" if m["postponed"] else "")
        row["time"] = ar_time(m["ko"])
        if m.get("round"):
            row["stadium"] = f"دوري الدرجة الأولى — الجولة {m['round']}"
        seen.add(pair)
        out.append((m["postponed"], m["ko"].date(), row))
    # مباراة مضافة يدوياً ولم تأتِ من المصدر: تبقى ما دام موعدها لم يمر
    for f in old:
        d = parse_ar_date(f.get("date"))
        if (f["home"], f["away"]) not in seen | finished_pairs and d and d >= now.date():
            out.append(("مؤجلة" in f["date"], d, f))
    out.sort(key=lambda x: x[:2])
    if out:
        data["fixtures"] = [x[2] for x in out]

    upcoming = sorted((m for m in matches if not m["finished"] and not m["postponed"]
                       and m["ko"] > now - timedelta(hours=3)), key=lambda m: m["ko"])
    if not upcoming:
        return
    m = upcoming[0]
    row = next(f for f in data["fixtures"] if (f["home"], f["away"]) == (m["home"], m["away"]))
    prev = data.get("nextMatch") or {}
    same = (prev.get("home"), prev.get("away")) == (m["home"], m["away"])
    rnd = re.search(r"الجولة\s*(\d+)", row["stadium"])
    stadium, stadium_en = row["stadium"], "Saudi First Division" + (f" — Round {rnd.group(1)}" if rnd else "")
    if m["home"] == ZULFI:
        stadium = "ملعب نادي الزلفي" + (f" — الجولة {rnd.group(1)}" if rnd else "")
        stadium_en = "Al Zulfi Stadium" + (f" — Round {rnd.group(1)}" if rnd else "")
    if same and prev.get("stadium"):
        stadium, stadium_en = prev["stadium"], prev.get("stadiumEn") or stadium_en
    nxt = {k: v for k, v in prev.items() if not k.startswith("_")}
    nxt.update({
        "id": row["id"], "home": m["home"], "away": m["away"],
        "homeLogo": row["homeLogo"], "awayLogo": row["awayLogo"], "awayBadge": row["awayBadge"],
        "stadium": stadium, "stadiumEn": stadium_en,
        "homeEn": CLUB_EN.get(m["home"], m["home"]), "awayEn": CLUB_EN.get(m["away"], m["away"]),
        "dateText": f"{ar_date(m['ko'])} | {ar_time(m['ko'])}",
        "dateTextEn": m["ko"].strftime("%b ") + str(m["ko"].day) + m["ko"].strftime(" | %I:%M %p KSA"),
        "targetIso": m["ko"].astimezone(timezone.utc).isoformat(),
        "fotmobId": m.get("fm") or (m["id"] if str(m["id"]).isdigit() else None),
    })
    if not nxt["fotmobId"]:
        del nxt["fotmobId"]
    data["nextMatch"] = nxt


def player_stats_file(match_id):
    # داخل assets/ext لأن الـ workflow يرفعه تلقائياً. ملف لكل مباراة يُحمَّل عند فتحها فقط فلا يثقل data.json
    return DATA_PATH.parent / "assets" / "ext" / f"pm-{match_id}.json"


def save_player_stats(match_id, content):
    """يحفظ إحصائيات اللاعبين في المباراة، ولا يستبدل نسخة محفوظة بأفقر منها."""
    path, new = player_stats_file(match_id), extract_player_stats(content)
    old = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    if new and new != old and len(new) >= len(old):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(new, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(new)


def fill_row_details(row, match_id, names, halves=True, fresh=False):
    """يكمل الناقص فقط في صف المباراة ولا يستبدل المحفوظ. fresh: مباراة جديدة، فنأخذ تصحيحات المصدر أيضاً."""
    # بالرقم وليس برابط الفريقين: ذاك يفتح آخر مواجهة بينهما فتختلط مباراة الذهاب بالإياب
    page = extract_next_data(fetch_text(f"{ORIGIN}/ar/match/{match_id}" + (f"?t={int(time.time() // 60)}" if fresh else "")))["props"]["pageProps"]
    if str((page.get("general") or {}).get("matchId")) != str(match_id):
        raise ValueError("المصدر أعاد مباراة أخرى")
    # شبكة المصدر تحفظ الصفحة 10 دقائق: نسخة من وقت اللعب تسجل أرقاماً وتبديلات ناقصة
    if not ((page.get("header") or {}).get("status") or {}).get("finished"):
        raise ValueError("الصفحة من قبل صافرة النهاية، ننتظر التحديث القادم")
    content = page.get("content") or {}
    found = {
        "matchStats": extract_match_stats(content),
        "matchLineups": extract_match_lineups(content, names),
        "matchEvents": extract_match_events(content, names),
    }
    if halves:
        found["matchHalves"] = extract_half_stats(content)
    for key, val in found.items():
        if val and (not row.get(key) or (fresh and len(val) >= len(row[key]))):
            row[key] = val
    found["players"] = save_player_stats(match_id, content)
    potm = (content.get("matchFacts") or {}).get("playerOfTheMatch") or {}
    if potm.get("id") and not row.get("potm"):
        full = potm.get("name")
        full = full.get("fullName") if isinstance(full, dict) else full
        row["potm"] = names.get(str(potm["id"])) or full or ""
    return found


def player_names(data):
    return {str(p["fotmobId"]): f"{p.get('first', '')} {p.get('last', '')}".strip()
            for p in data.get("players") or [] if p.get("fotmobId")}


def fill_match_details(data, matches, full):
    names = player_names(data)
    by_id = {m["id"]: m for m in matches}
    recent = datetime.now(KSA) - timedelta(days=14)
    for row in data["results"]:
        m = by_id.get(row.get("fotmobId"))
        if not m:
            continue
        # المصدر يراجع أرقام اللاعبين وتقييماتهم بعد المباراة، فنعيد قراءتها ليوم ونصف
        fresh = m["ko"] > datetime.now(KSA) - timedelta(hours=36)
        if (not fresh and player_stats_file(m["id"]).exists()
                and all(row.get(k) for k in ("matchStats", "matchLineups", "matchEvents", "matchHalves"))):
            continue
        if not full and m["ko"] < recent:
            continue
        try:
            f = fill_row_details(row, m["id"], names, fresh=fresh)
            print(f"[OK] تفاصيل {row['home']} × {row['away']}: {len(f['matchStats'])} إحصائية، "
                  f"{len(f['matchEvents'] or [])} حدث، تشكيلة={'نعم' if f['matchLineups'] else 'لا'}، لاعبين={f.get('players', 0)}")
            time.sleep(0.4)
        except Exception as exc:
            print(f"[WARN] تفاصيل {row['home']} × {row['away']}: {exc!r}", file=sys.stderr)


def position_group(positions):
    code = (positions or [0])[0]
    if not code:
        return None
    return "GK" if code < 30 else "DEF" if code < 60 else "MID" if code < 90 else "FWD"


def league_percentile(items, item, key):
    """ترتيب اللاعب (0-100) بين لاعبي مركزه في الدوري ممن لعبوا 270 دقيقة فأكثر."""
    group = position_group(item.get("Positions"))
    pool = [x for x in items if (x.get("MinutesPlayed") or 0) >= 270]
    same = [x for x in pool if position_group(x.get("Positions")) == group]
    if group and len(same) >= 8:
        pool = same
    if len(pool) < 8:
        return None
    val = item["StatValue"]
    others = [x["StatValue"] for x in pool if x is not item]
    better = sum(val < v if key in LOWER_IS_BETTER else val > v for v in others)
    return round(100 * (better + 0.5 * sum(v == val for v in others)) / len(others))


def update_player_stats(players, categories, season_id=None, primary_id=None, season=SEASON_LONG):
    """إحصائيات الموسم. لا تُقرأ من قائمة الفريق لأنها ترجع أصفاراً."""
    by_id = {str(p["fotmobId"]): p for p in players if p.get("fotmobId") and p.get("group") != "الجهاز الفني"}

    def load(cat):
        url = cat.get("fetchAllUrl") or ""
        if season_id:
            url = url.replace(f"/season/{primary_id}/", f"/season/{season_id}/")
        try:
            return cat.get("name"), json.loads(fetch_text(url, retries=1))
        except Exception:
            return cat.get("name"), None

    ok = 0
    with ThreadPoolExecutor(4) as pool:
        loaded = list(pool.map(load, categories))
    for key, payload in loaded:
        if not key or not payload:
            continue
        ok += 1
        for top in payload.get("TopLists") or []:
            items = [x for x in top.get("StatList") or [] if x.get("StatValue") is not None]
            for item in items:
                p = by_id.get(str(item.get("ParticiantId") or item.get("ParticipantId")))
                if not p or str(item.get("TeamId")) != str(TEAM_ID):
                    continue
                val = item["StatValue"]
                p.setdefault("statsBySeason", {}).setdefault(season, {})[key] = val
                rank = league_percentile(items, item, key)
                if rank is not None:
                    p.setdefault("ranksBySeason", {}).setdefault(season, {})[key] = rank
                if season != SEASON_LONG:
                    continue
                if not isinstance(p.get("detailedStats"), dict):
                    p["detailedStats"] = {}
                p["detailedStats"][key] = val
                if key in DIRECT_STATS:
                    field, cast = DIRECT_STATS[key]
                    p[field] = cast(val)
    print(f"[{'OK' if ok else 'WARN'}] إحصائيات اللاعبين {season}: {ok}/{len(categories)} فئة")
    return {key: payload for key, payload in loaded if key and payload}


def refresh_clubs(data, src, payloads, force=False):
    """أرقام الأندية ولاعبي الدوري للمقارنة. أي خلل فيها لا يوقف تحديث الموقع."""
    ext = DATA_PATH.parent / "assets" / "ext"
    stamp = lambda: (ext / "clubs.json").stat().st_mtime_ns if (ext / "clubs.json").exists() else 0
    before = stamp()
    try:
        update_clubs(data, ext / "clubs.json", src.get("team_categories") or [], payloads, fetch_text, federation_records, force)
    except Exception as exc:
        print(f"[WARN] تعذرت أرقام الأندية: {exc!r}", file=sys.stderr)
    try:
        update_goals(data, ext / "goals.json", fetch_text)
    except Exception as exc:
        print(f"[WARN] دقائق أهداف الدوري: {exc!r}", file=sys.stderr)
    try:
        update_coach_seasons(data, src.get("coaches"))
        if payloads and (force or stamp() != before or not (ext / "league.json").exists()):  # مع تحديث الأندية فقط، وليس كل ساعة
            update_league(data, ext / "league.json", payloads, {r["clubEn"]: r["id"] for r in src["standings"]}, fetch_text, extract_next_data)
    except Exception as exc:
        print(f"[WARN] تعذرت أرقام لاعبي الدوري: {exc!r}", file=sys.stderr)
    try:
        lineups = [r.get("matchLineups") or {} for r in data.get("results") or []]
        extra = [x["id"] for lu in lineups for k in ("home", "away", "homeSubs", "awaySubs") for x in lu.get(k) or [] if x.get("id")]
        update_people(ext, fetch_text, fetch_image, extract_next_data, extra=extra)
        small_squad_photos(data, DATA_PATH.parent)
    except Exception as exc:
        print(f"[WARN] صور لاعبي الدوري: {exc!r}", file=sys.stderr)
    try:
        fill_careers(data, fetch_text, extract_next_data)  # لاعب جديد بلا مسيرة: تُجلب مرة واحدة
    except Exception as exc:
        print(f"[WARN] مسيرة اللاعبين: {exc!r}", file=sys.stderr)


def season_start():
    now = datetime.now(KSA).date()
    return date(now.year if now.month >= 7 else now.year - 1, 7, 1)


def update_appearances(data):
    """المشاركات تُعد من جديد كل مرة من كل مباريات الدوري هذا الموسم (مثل الدقائق والأهداف)، فاللاعب المضاف متأخراً لا تفوته مباراة."""
    start = season_start()
    rows = [(d, r) for r in data["results"] for d in [parse_ar_date(r.get("date"))]
            if d and d >= start and "دوري" in str(r.get("stadium")) and r.get("matchLineups")]
    if not rows:
        return
    players = [p for p in data["players"] if p.get("group") != "الجهاز الفني"]
    by_id = {str(p["fotmobId"]): p for p in players if p.get("fotmobId")}
    by_name = {f"{p.get('first', '')} {p.get('last', '')}".strip(): p for p in players}
    by_num = {str(p["num"]): p for p in players if p.get("num") not in (None, "", "--")}
    count = {p["id"]: dict.fromkeys(("starts", "subsIn", "benchUnused"), 0) for p in players}
    for _, row in sorted(rows, key=lambda x: x[0]):
        side = "home" if row["home"] == ZULFI else "away"
        for group, starter in ((side, True), (side + "Subs", False)):
            for x in row["matchLineups"].get(group) or []:
                known = str(x.get("id") or "0") != "0"
                p = by_id.get(str(x.get("id"))) or by_name.get(x["name"].strip()) or (None if known else by_num.get(str(x.get("num"))))
                if not p:
                    continue
                count[p["id"]]["starts" if starter else "subsIn" if x["pos"].startswith("دخل") else "benchUnused"] += 1
                if str(p.get("num") or "--") == "--" and x.get("num"):
                    p["num"] = str(x["num"])  # قائمة الفريق أحياناً بلا رقم، والتشكيلة فيها الرقم
    for p in players:
        n = count[p["id"]]
        if any(n.values()) or p.get("appearances") is not None:
            p.update(n, appearances=n["starts"] + n["subsIn"])
    data["playerAppsThrough"] = max(d for d, _ in rows).isoformat()


def fill_minutes(data):
    """دقائق من لا يذكرهم المصدر في قوائمه (دقائق قليلة): تُجمع من ملفات مباريات الدوري هذا الموسم."""
    start = season_start()
    for p in data["players"]:
        if not int(p.get("appearances") or 0) or not (p.get("minutes") is None or p.get("minutesFromMatches")):
            continue
        total = 0
        for row in data["results"]:
            d, side = parse_ar_date(row.get("date")), "h" if row["home"] == ZULFI else "a"
            path = player_stats_file(row.get("fotmobId") or 0)
            if d and d >= start and "دوري" in str(row.get("stadium")) and path.exists():
                got = json.loads(path.read_text(encoding="utf-8")).get(f"{side}{p.get('num')}") or {}
                total += int((got.get("s") or {}).get("minutes_played") or 0)
        if total:
            p["minutes"], p["minutesFromMatches"] = total, True


# {قسم المصدر: (الخط, الخط بالإنجليزي, المركز)}
SQUAD_GROUPS = {"keepers": ("حراسة المرمى", "Goalkeepers", "حارس مرمى"), "defenders": ("خط الدفاع", "Defenders", "الدفاع"),
                "midfielders": ("خط الوسط", "Midfielders", "الوسط"), "attackers": ("خط الهجوم", "Forwards", "الهجوم")}
COUNTRIES = {"KSA": "السعودية", "JOR": "الأردن", "BRA": "البرازيل", "MLI": "مالي", "TUN": "تونس", "ALB": "ألبانيا", "COD": "الكونغو الديمقراطية",
             "CGO": "الكونغو", "CIV": "ساحل العاج", "FRA": "فرنسا", "SEN": "السنغال", "NGA": "نيجيريا", "GHA": "غانا", "CMR": "الكاميرون",
             "MAR": "المغرب", "ALG": "الجزائر", "DZA": "الجزائر", "EGY": "مصر", "SYR": "سوريا", "YEM": "اليمن", "IRQ": "العراق", "SDN": "السودان",
             "PLE": "فلسطين", "ARG": "الأرجنتين", "COL": "كولومبيا", "POR": "البرتغال", "ESP": "إسبانيا", "SRB": "صربيا", "CRO": "كرواتيا",
             "GAM": "غامبيا", "GUI": "غينيا", "BFA": "بوركينا فاسو", "TOG": "توغو", "BEN": "بنين", "CPV": "الرأس الأخضر", "ANG": "أنغولا"}


def link_players(data, squad):
    """لاعب انضاف من اللوحة بلا رقم المصدر (fotmobId) تضيع إحصائياته: نربطه بالاسم الكامل، أو بالرقم مع الاسم الأول، أو باسمه الوحيد في المصدر (مارلون)."""
    names = json.loads((DATA_PATH.parent / "names.json").read_text(encoding="utf-8"))
    known = known_words(names)
    taken = {str(p["fotmobId"]) for p in data["players"] if p.get("fotmobId")}
    members = [(m, (names.get(m["name"]) or transliterate(m["name"], known) or m["name"]).split())
               for part in squad if SQUAD_GROUPS.get(part.get("title")) for m in part.get("members") or []]
    for p in data["players"]:
        if p.get("fotmobId") or p.get("group") == "الجهاز الفني":
            continue
        full = f"{p.get('first', '')} {p.get('last', '')}".split()
        en = f"{p.get('firstEn', '')} {p.get('lastEn', '')}".strip().lower()
        num = str(p.get("num") or "--")
        hits = [m for m, ar in members if str(m["id"]) not in taken and full and ar and
                (ar == full or en == m["name"].lower() or (ar[0] == full[0] and num != "--" and num == str(m.get("shirtNumber") or "")) or ar == full[:1])]
        if len(hits) == 1:
            p["fotmobId"] = hits[0]["id"]
            if not p.get("firstEn"):
                p["firstEn"], _, p["lastEn"] = hits[0]["name"].partition(" ")
            taken.add(str(hits[0]["id"]))
            print(f"[OK] ربط {' '.join(full)} بالمصدر: {hits[0]['name']}")


def update_squad(data, squad, force=False):
    """بيانات اللاعبين من قائمة الفريق. لا نحذف أحداً، والرقم المكتوب يدوياً لا يتغير إلا من زر اللوحة (force)."""
    players = data["players"]
    link_players(data, squad)
    by_id = {str(p["fotmobId"]): p for p in players if p.get("fotmobId")}
    names = known = None
    # من سبق أن كان في القائمة وليس فيها الآن حذفه المشرف: لا نرجعه
    seen = {str(i) for i in data.get("squadSeen") or []} | set(by_id) | {str(r["fotmobId"]) for r in data.get("removedPlayers") or [] if r.get("fotmobId")}
    data["squadSeen"] = sorted(seen | {str(m["id"]) for part in squad if SQUAD_GROUPS.get(part.get("title")) for m in part.get("members") or []})
    for part in squad:
        group = SQUAD_GROUPS.get(part.get("title"))
        for m in part.get("members") or []:
            if not group:
                continue
            num = str(m.get("shirtNumber") or "")
            p = by_id.get(str(m["id"]))
            if p is None and str(m["id"]) in seen:
                continue
            if p is None:
                if names is None:
                    names = json.loads((DATA_PATH.parent / "names.json").read_text(encoding="utf-8"))
                    known = known_words(names)
                name = (names.get(m["name"]) or transliterate(m["name"], known) or m["name"]).split(" ", 1)
                en = m["name"].split(" ", 1)
                p = {"id": f"fm-{m['id']}", "num": num or "--", "first": name[0], "last": name[1] if len(name) > 1 else "",
                     "firstEn": en[0], "lastEn": en[1] if len(en) > 1 else "", "group": group[0], "groupEn": group[1], "pos": group[2],
                     "nat": COUNTRIES.get(m.get("ccode"), ""), "photo": "", "bio": "", "fotmobId": m["id"], "joined": SEASON_LONG[:5] + SEASON_LONG[-2:],
                     "goals": 0, "assists": 0, "yellowCards": 0, "redCards": 0, "appearances": 0, "starts": 0, "subsIn": 0, "benchUnused": 0,
                     "stats": "0 مباراة (0 أساسي)", "statsEn": "0 apps (0 starts)"}
                players.append(p)
                print(f"[OK] لاعب جديد: {m['name']}")
            if num and (force or str(p.get("num") or "--") == "--"):
                p["num"] = num
            for key, src in (("age", "age"), ("height", "height"), ("dateOfBirth", "dateOfBirth"), ("positionCode", "positionIdsDesc")):
                if m.get(src):
                    p[key] = m[src]
            # «السعودية» كانت القيمة الافتراضية لمن لم تُعرف جنسيته
            if m.get("ccode") in COUNTRIES and p.get("nat") in (None, "", "السعودية") and p.get("nat") != COUNTRIES[m["ccode"]]:
                p["nat"], p["natEn"] = COUNTRIES[m["ccode"]], m.get("cname") or ""
                print(f"[OK] جنسية {m['name']}: {p['nat']}")
            if p.get("age"):
                p["stats"] = re.sub(r"العمر: \d+", f"العمر: {p['age']}", str(p.get("stats") or ""))
                p["statsEn"] = re.sub(r"Age: \d+", f"Age: {p['age']}", str(p.get("statsEn") or ""))


def true_ratings(data):
    """التقييم من المصدر فقط. ومن لم يعطه المصدر معدلاً نحسبه من 5 مباريات مقيّمة فأكثر، وإلا يبقى فارغاً (شرطة في الموقع)."""
    rated = {}
    for m in data.get("results") or []:
        side, lineups = "home" if m.get("home") == "الزلفي" else "away", m.get("matchLineups") or {}
        for row in (lineups.get(side) or []) + (lineups.get(side + "Subs") or []):
            if re.fullmatch(r"\d+(\.\d+)?", str(row.get("rating") or "")):
                rated.setdefault(str(row.get("num")), []).append(float(row["rating"]))
    for p in data["players"]:
        if p.get("group") == "الجهاز الفني":
            continue
        official, mine = (p.get("detailedStats") or {}).get("rating"), rated.get(str(p.get("num")), [])
        p["rating"] = f"{float(official):.2f}" if official else f"{sum(mine) / len(mine):.2f}" if len(mine) >= 5 else ""
        if not p["rating"]:
            for key in ("stats", "statsEn"):
                p[key] = re.sub(r"(\s*\|\s*)?(تقييم|Rating) \d+(\.\d+)?", "", str(p.get(key) or "")).strip(" |")


def refresh_player_text(players):
    """يحدّث الأرقام داخل سطر الوصف مع إبقاء صيغته كما هي."""
    for p in players:
        if p.get("appearances") is None or p.get("group") == "الجهاز الفني":
            continue
        a, s, b = int(p["appearances"]), int(p.get("starts") or 0), int(p.get("benchUnused") or 0)
        for key, main, bench in (("stats", (r"\d+ مباراة \(\d+ أساسي\)", f"{a} مباراة ({s} أساسي)"),
                                  (r"0 مباراة \(دكة البدلاء: \d+\)", f"0 مباراة (دكة البدلاء: {b})")),
                                 ("statsEn", (r"\d+ apps \(\d+ starts\)", f"{a} apps ({s} starts)"),
                                  (r"0 apps \(Bench: \d+\)", f"0 apps (Bench: {b})"))):
            text = re.sub(main[0], main[1], str(p.get(key) or ""))
            text = re.sub(bench[0], main[1] if a else bench[1], text)
            if re.fullmatch(r"\d+\.\d+", str(p.get("rating"))):
                text = re.sub(r"(تقييم|Rating) \d+\.\d+", rf"\g<1> {p['rating']}", text)
            if text:
                p[key] = text


def fix_videos(data):
    """روابط تيك توك المختصرة لا تعمل داخل الموقع: نحولها إلى رقم المقطع."""
    for v in data.get("videos") or []:
        raw = str(v.get("rawUrl") or v.get("ytId") or "")
        if "tiktok.com" not in raw or re.fullmatch(r"\d{15,22}", str(v.get("ytId") or "")):
            continue
        try:
            info = json.loads(fetch_text("https://www.tiktok.com/oembed?url=" + urllib.parse.quote(raw, safe=""), 1))
            v["ytId"], v["platform"] = str(info["embed_product_id"]), "tiktok"
            print(f"[OK] مقطع: {v.get('title')}")
        except Exception as exc:
            print(f"[WARN] مقطع {v.get('title')}: {exc!r}", file=sys.stderr)


def save_upload(raw, ext):
    name = hashlib.sha1(raw).hexdigest()[:16] + "." + ext
    folder = DATA_PATH.parent / "assets" / "uploads"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / name).write_bytes(raw)
    return f"./assets/uploads/{name}"


def cover_image(url):
    """يحفظ غلاف مقطع بعرض 540 ليبقى الموقع خفيفاً."""
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=15) as resp:
        raw = resp.read(5_000_000)
    try:
        import io
        from PIL import Image
        img = Image.open(io.BytesIO(raw)).convert("RGB")
        img.thumbnail((540, 960))
        out = io.BytesIO()
        img.save(out, "JPEG", quality=80, optimize=True, progressive=True)
        return save_upload(out.getvalue(), "jpg")
    except ImportError:
        if raw[:3] == b"\xff\xd8\xff" and len(raw) <= 800_000:
            return save_upload(raw, "jpg")
        raise


def externalize_images(node):
    """ينقل الصور المضمّنة (Base64) إلى ملفات في assets/uploads ليخف data.json."""
    for key, val in (node.items() if isinstance(node, dict) else enumerate(node)):
        if isinstance(val, (dict, list)):
            externalize_images(val)
        elif isinstance(val, str) and len(val) > 2000:
            m = re.fullmatch(r"data:image/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=\s]+)", val)
            if not m:
                continue
            raw = base64.b64decode(m.group(2))
            node[key] = save_upload(raw, m.group(1).replace("jpeg", "jpg"))


IMAGE_KEYS = {"logo", "homeLogo", "awayLogo", "photo", "img", "thumb", "bgImg"}
IMAGE_TYPES = ((b"\x89PNG", "png"), (b"\xff\xd8\xff", "jpg"), (b"GIF8", "gif"))


def fetch_image(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=10) as resp:
        raw = resp.read(400_001)
    ext = next((e for magic, e in IMAGE_TYPES if raw.startswith(magic)), None)
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        ext = "webp"
    if not ext or len(raw) > 400_000:
        raise ValueError("ليست صورة مدعومة")
    return raw, ext


def localize_images(data):
    """ينسخ شعارات الأندية وصور اللاعبين إلى assets/ext: بعض الأجهزة والشبكات تحجب المواقع الخارجية فتختفي الصور."""
    folder = DATA_PATH.parent / "assets" / "ext"
    folder.mkdir(parents=True, exist_ok=True)
    have = {f.stem: f.name for f in folder.iterdir()}
    refs = []

    def walk(node):
        for key, val in (node.items() if isinstance(node, dict) else enumerate(node)):
            if isinstance(val, (dict, list)):
                walk(val)
            elif key in IMAGE_KEYS and isinstance(val, str) and val.startswith("https://"):
                m = re.search(r"365scores\.com/.*/(Competitors|Athletes)/(\d+)$", val)
                stem = f"{m.group(1)[0].lower()}-{m.group(2)}" if m else "x-" + hashlib.sha1(val.encode()).hexdigest()[:16]
                refs.append((node, key, val, stem))

    walk(data)
    missing = {stem: url for _, _, url, stem in refs if stem not in have}

    def grab(item):
        try:
            raw, ext = fetch_image(item[1])
            (folder / f"{item[0]}.{ext}").write_bytes(raw)
            return item[0], f"{item[0]}.{ext}"
        except Exception as exc:
            print(f"[WARN] صورة {item[1]}: {exc!r}", file=sys.stderr)
            return None

    with ThreadPoolExecutor(8) as pool:
        have.update(filter(None, pool.map(grab, missing.items())))
    for node, key, _, stem in refs:
        if stem in have:
            node[key] = "./assets/ext/" + have[stem]


def match_awaiting_result(data):
    """هل انتهى وقت مباراة ولم تُسجَّل، أو نقصت تفاصيل آخر مباراة خلال يومين؟"""
    now = datetime.now(timezone.utc)
    try:
        if now >= parse_utc(data["nextMatch"]["targetIso"]) + timedelta(minutes=105):
            return True
    except (KeyError, ValueError):
        return True
    last = (data.get("results") or [{}])[0]
    d = parse_ar_date(last.get("date"))
    return bool(d and (now.date() - d).days <= 1 and not (last.get("matchEvents") and last.get("matchLineups")))


REQUEST_PATH = DATA_PATH.parent / ".github" / "sync-request.json"
REQUEST_PARTS = {"full": ["--full"], "players": ["--players"], "standings": ["--standings"], "stats": ["--stats"], "videos": ["--videos"]}


def pending_request():
    """طلب تحديث من أزرار اللوحة: {id, part}، ونكتب done بعد تنفيذه لتعرف اللوحة أنه انتهى."""
    try:
        req = json.loads(REQUEST_PATH.read_text(encoding="utf-8"))
        return req if req.get("id") and req.get("done") != req["id"] and req.get("part") in REQUEST_PARTS else None
    except (OSError, ValueError, AttributeError):
        return None


def run():
    req = pending_request()
    if not req:
        return main()
    if "--images" in sys.argv or "--after-match" in sys.argv or len(sys.argv) == 1:
        sys.argv[1:] = REQUEST_PARTS[req["part"]]
    try:
        ok = main() == 0
    except Exception as exc:
        print(f"[ERROR] {exc!r}", file=sys.stderr)
        ok = False
    REQUEST_PATH.write_text(json.dumps({**req, "done": req["id"], "ok": ok}, ensure_ascii=False) + "\n", encoding="utf-8")
    return 0  # حتى تُحفظ النتيجة وتقرأها اللوحة


def save(data, before):
    if data == before:
        print("[INFO] لا يوجد جديد")
        return 0
    data["_updatedAt"] = int(time.time() * 1000)
    tmp = DATA_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, DATA_PATH)
    print("[OK] حُفظ data.json")
    return 0


def older_than_saved(data, matches):
    """مباراة سجلنا نتيجتها قريباً والمصدر يقول ما انتهت: نسخة قديمة ترجّع الترتيب والمباراة القادمة للوراء."""
    saved = {str(r["fotmobId"]) for r in data.get("results") or [] if r.get("fotmobId")}
    recent = datetime.now(KSA) - timedelta(hours=12)
    return next((m for m in matches if not m["finished"] and not m["postponed"] and str(m["id"]) in saved
                 and recent < m["ko"] < datetime.now(KSA)), None)


def main():
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    before = copy.deepcopy(data)
    if "--images" in sys.argv:  # بعد كل نشر من اللوحة: تخفيف الملف فقط
        externalize_images(data)
        localize_images(data)
        small_squad_photos(data, DATA_PATH.parent)
        return save(data, before)
    if "--after-match" in sys.argv and not match_awaiting_result(data):
        print("[INFO] لا توجد مباراة منتهية بانتظار التسجيل")
        return 0
    if "--videos" in sys.argv:  # زر سحب المقاطع
        if not pull_clips(data, fetch_text, cover_image):
            return 1
        return save(data, before)
    src = load_source()
    if src is None:
        print("[ERROR] فشلت كل المصادر — لم يتغير شيء", file=sys.stderr)
        return 1

    if "--players" in sys.argv or "--stats" in sys.argv:  # زرّا اللاعبين والإحصائيات
        if "--players" in sys.argv:
            if not src.get("squad"):
                print("[ERROR] قائمة الفريق غير متوفرة الآن", file=sys.stderr)
                return 1
            update_squad(data, src["squad"], force=True)
        else:
            if not src["categories"]:
                print("[ERROR] الإحصائيات غير متوفرة الآن", file=sys.stderr)
                return 1
            refresh_clubs(data, src, update_player_stats(data["players"], src["categories"]), force=True)
            update_appearances(data)
            fill_minutes(data)
        true_ratings(data)
        match_ratings(data, DATA_PATH.parent / "assets" / "ext")
        refresh_player_text(data["players"])
        return save(data, before)

    old = older_than_saved(data, src["matches"])
    if old:
        print(f"[INFO] نسخة المصدر أقدم من المحفوظ ({old['home']} × {old['away']}) — ننتظر التحديث القادم")
        return 0
    logos = build_logos(data)
    merge_standings(data, src["standings"], logos)
    merge_results(data, src["matches"], logos)
    merge_fixtures(data, use_federation_dates(src["matches"], load_federation_fixtures()), logos)
    if "--standings" in sys.argv:  # زر تحديث جدول الدوري
        localize_images(data)
        return save(data, before)
    fill_match_details(data, src["matches"], "--full" in sys.argv)
    update_squad(data, src.get("squad") or [])
    refresh_clubs(data, src, update_player_stats(data["players"], src["categories"]))
    update_appearances(data)
    fill_minutes(data)
    true_ratings(data)
    match_ratings(data, DATA_PATH.parent / "assets" / "ext")
    refresh_player_text(data["players"])
    fix_videos(data)
    pull_clips(data, fetch_text, cover_image)
    update_names(data, fetch_text, parse_ar_date)
    safe_update(DATA_PATH.parent / "assets" / "ext", SAFF_API, fetch_text, fetch_image, build_logos(data))
    externalize_images(data)
    localize_images(data)

    # صمام أمان: لا نحفظ أبداً نسخة أفقر من السابقة
    rich = lambda d: sum(bool(r.get("matchStats")) for r in d.get("results") or [])
    if (rich(data) < rich(before) or len(data["results"]) < len(before.get("results") or [])
            or len(data["players"]) < len(before.get("players") or [])):
        print("[ERROR] النتيجة تفقد بيانات محفوظة — أُلغي الحفظ", file=sys.stderr)
        return 1
    return save(data, before)


if __name__ == "__main__":
    raise SystemExit(run())
