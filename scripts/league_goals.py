"""دقائق أهداف كل مباريات الدوري هذا الموسم: assets/ext/goals.json (صفحة «على طريقة أوبتا»).
السطر: [التاريخ، الجولة، المضيف، الضيف، له، عليه، أهداف الشوط الأول للمضيف، وللضيف، الأهداف، الطرد].
الأهداف null إذا كانت دقائقها ناقصة في المصدر، ونعيد قراءتها 3 أيام بعد المباراة."""
import json
import re
import sys
from datetime import date, timedelta
from concurrent.futures import ThreadPoolExecutor

from names_ar import API, QUERY

LEAGUE = 5502
MAX_PAGES = 40
# مباريات ناقصة الأهداف في المصدر، ودقائقها من صفحة المباراة في FotMob (تنفع لهذا الموسم فقط)
KNOWN = {"4795651": [[17, 0, 1, ""], [24, 0, 1, ""], [65, 0, 0, ""], [90, 3, 1, ""], [90, 6, 1, ""]], "4795628": [[80, 0, 1, ""]], "4795629": [[68, 0, 1, ""]]}


def _get(fetch_text, path):
    return json.loads(fetch_text(f"{API}{path}{'&' if '?' in path else '?'}{QUERY}", retries=1))


def finished(g):
    return g.get("statusGroup") == 4 and all((g[k].get("score") or 0) >= 0 for k in ("homeCompetitor", "awayCompetitor")) and not re.search("تأجل|ألغي|مؤجل", g.get("statusText") or "")


def goals_of(game):
    """[الدقيقة، بدل الضائع، 1 لصاحب الأرض و0 للضيف، نوع: '' أو pen أو own]، أو None إذا ما طابقت النتيجة."""
    home, away = game["homeCompetitor"], game["awayCompetitor"]
    out, reds = [], []
    for e in game.get("events") or []:
        kind, side = e.get("eventType") or {}, 1 if e.get("competitorId") == home["id"] else 0
        t = [int(e.get("gameTime") or 0), int(e.get("addedTime") or 0), side]
        if kind.get("id") == 1:
            sub = str(kind.get("subTypeName") or "")
            out.append(t + ["pen" if "جزاء" in sub else "own" if "عكسي" in sub or "بالخطأ" in sub or "ذاتي" in sub else ""])
        elif kind.get("id") == 3:
            reds.append(t)
    want = (int(home["score"]), int(away["score"]))
    if (sum(1 for x in out if x[2]), sum(1 for x in out if not x[2])) != want:
        flip = [x[:2] + [1 - x[2] if x[3] == "own" else x[2], x[3]] for x in out]  # الهدف العكسي قد يُكتب باسم فريق اللاعب
        if (sum(1 for x in flip if x[2]), sum(1 for x in flip if not x[2])) != want:
            return None
        out = flip
    return sorted(out), reds


def half_time(game):
    row = next((s for s in game.get("stages") or [] if s.get("id") == 7 and s.get("isEnded")), None)
    return [int(row["homeCompetitorScore"]), int(row["awayCompetitorScore"])] if row else None


def update_goals(data, path, fetch_text):
    try:
        old = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        old = {}
    table = data.get("standings") or []
    by_id = {}
    for r in table:
        m = re.search(r"c-(\d+)\.", r.get("logo") or "")
        if m:
            by_id[int(m.group(1))] = r["club"]
    played = sum(r["p"] for r in table) // 2
    try:
        page = _get(fetch_text, f"/web/games/results/?competitions={LEAGUE}")
    except Exception as exc:
        print(f"[WARN] دقائق الأهداف: {exc!r}", file=sys.stderr)
        return
    games, season = {}, max((g.get("seasonNum") or 0 for g in page.get("games") or []), default=0)
    known = (old.get("games") or {}) if old.get("season") == season else {}
    recent = str(date.today() - timedelta(days=3))
    known = {i: v for i, v in known.items() if v[8] is not None or v[0] < recent}
    if len(known) >= played > 0:
        return
    for _ in range(MAX_PAGES):
        rows = [g for g in page.get("games") or [] if g.get("seasonNum") == season and g.get("competitionId") == LEAGUE]
        fresh = [g for g in rows if str(g["id"]) not in games]
        games.update({str(g["id"]): g for g in fresh})
        back = (page.get("paging") or {}).get("previousPage")
        if not back or not fresh:
            break
        if len(known) + sum(1 for i, g in games.items() if i not in known and finished(g)) >= played:
            break
        try:
            page = _get(fetch_text, back)
        except Exception:
            break
    todo = [i for i, g in games.items() if finished(g) and i not in known]

    def load(i):
        try:
            return i, _get(fetch_text, f"/web/game/?gameId={i}")["game"]
        except Exception:
            return i, None

    out, bad = dict(known), []
    with ThreadPoolExecutor(3) as pool:
        for i, g in pool.map(load, todo):
            clubs = g and [by_id.get(g[k]["id"]) for k in ("homeCompetitor", "awayCompetitor")]
            half = g and half_time(g)
            if not half or not all(clubs):
                bad.append((i, clubs))
                continue
            got = (KNOWN[i], []) if i in KNOWN else goals_of(g)
            # دقائق الأهداف لازم تعطي نفس نتيجة الشوط الأول
            if got and [sum(1 for x in got[0] if x[0] <= 45 and x[2] == s) for s in (1, 0)] != half:
                got = None
            if not got:
                bad.append((i, clubs))
            out[i] = [g["startTime"][:10], g.get("roundNum") or 0, clubs[0], clubs[1], int(g["homeCompetitor"]["score"]), int(g["awayCompetitor"]["score"]), *half, *(got or (None, []))]
    if bad:
        print(f"[WARN] مباريات بلا دقائق مطابقة: {bad[:6]}", file=sys.stderr)
    if out != (old.get("games") or {}):
        path.write_text(json.dumps({"season": season, "games": dict(sorted(out.items(), key=lambda q: q[1][0]))}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[OK] دقائق أهداف {len(out)} من {played} مباراة")
