"""أرقام أندية الدوري كلها لخانة «مقارنة الأندية» في الصفحة الخاصة: assets/ext/clubs.json"""
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher

from names_ar import API, QUERY, known_words, plain, transliterate

PLAYER_LISTS = {"goals": 5, "goal_assist": 5, "_goals_and_goal_assist": 5, "rating": 5, "total_att_assist": 5,
                "big_chance_created": 5, "clean_sheet": 3, "mins_played": 5}
MAX_AGE_H = 24


def rows_of(payload):
    return [x for top in (payload or {}).get("TopLists") or [] for x in top.get("StatList") or [] if x.get("StatValue") is not None]


def league_results(records, clubs):
    """نتائج كل نادٍ من جدول الاتحاد السعودي، الأحدث أولاً: [التاريخ، أرضه؟، الخصم، له، عليه، الجولة]"""
    out = {c: [] for c in clubs}
    for r in sorted(records, key=lambda r: str(r.get("played_at")), reverse=True):
        home, away = r["home"]["name_ar"].strip(), r["away"]["name_ar"].strip()
        if r.get("status") != "previous" or r.get("goal_home") is None or r.get("goal_away") is None:
            continue
        gh, ga, day, rd = int(r["goal_home"]), int(r["goal_away"]), str(r["played_at"])[:10], r.get("round")
        if home in out and away in out:
            out[home].append([day, 1, away, gh, ga, rd])
            out[away].append([day, 0, home, ga, gh, rd])
    return out


def agrees(row, results):
    """نقبل النتائج فقط إذا طابقت أرقام جدول الترتيب."""
    return (len(results), sum(x[3] for x in results), sum(x[4] for x in results)) == (row["p"], row["gf"], row["ga"])


def missing_names(wanted, fetch_text):
    """أسماء لاعبي الأندية الأخرى بالعربي من قوائم 365Scores: يُقبل الاسم فقط إذا طابق الإنجليزي."""
    def get(path):
        return json.loads(fetch_text(f"{API}/web/{path}&{QUERY}", retries=1))
    try:
        teams = [r["competitor"]["id"] for r in get("standings/?competitions=5502")["standings"][0]["rows"]]
        with ThreadPoolExecutor(4) as pool:
            squads = list(pool.map(lambda i: get(f"squads/?competitors={i}"), teams))
        people = [("".join(plain(str(a.get("nameForURL") or "").replace("-", " "))), a["name"]) for q in squads for s in q.get("squads") or [] for a in s.get("athletes") or []]
        out = {}
        for en in wanted:
            key = "".join(plain(en))
            score, ar = max((SequenceMatcher(None, key, k).ratio(), ar) for k, ar in people)
            if score >= .9:
                out[en] = ar
        return out
    except Exception as exc:
        print(f"[WARN] أسماء 365Scores: {exc!r}", file=sys.stderr)
        return {}


def update_clubs(data, path, team_cats, player_payloads, fetch_text, load_records, force=False):
    table = data.get("standings") or []
    try:
        old = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        old = {}
    sign = "|".join(f"{r['club']}:{r['p']}:{r['gf']}:{r['ga']}" for r in table)
    whole = all(c.get("results") for c in (old.get("clubs") or {"": {}}).values())
    if not force and whole and old.get("sign") == sign and time.time() - old.get("at", 0) < MAX_AGE_H * 3600:
        return
    if not team_cats or not player_payloads:
        return

    def load(cat):
        try:
            return cat["name"], json.loads(fetch_text(cat["fetchAllUrl"], retries=1))
        except Exception:
            return cat.get("name"), None

    with ThreadPoolExecutor(4) as pool:
        teams = [(k, rows_of(p)) for k, p in pool.map(load, [{"name": (c.get("participant") or {}).get("stat", {}).get("name") or c.get("name"), "fetchAllUrl": c.get("fetchAllUrl") or ""} for c in team_cats])]
    if sum(1 for _, rows in teams if rows) < len(teams) * .8:
        print("[WARN] أرقام الأندية ناقصة — نبقي السابقة", file=sys.stderr)
        return

    names_path = path.parent.parent.parent / "names.json"
    names = json.loads(names_path.read_text(encoding="utf-8"))
    known = known_words(names)
    seen = {x["ParticipantName"] for k in PLAYER_LISTS for x in rows_of(player_payloads.get(k))}
    lost = sorted(n for n in seen if n not in names and not transliterate(n, known))
    if lost:
        found = missing_names(lost, fetch_text)
        if found:
            names.update(found)
            names_path.write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=0), encoding="utf-8")
    ours = {str(p["fotmobId"]): f"{p['first']} {p['last']}".strip() for p in data["players"] if p.get("fotmobId")}
    name = lambda x: ours.get(str(x.get("ParticiantId"))) or names.get(x["ParticipantName"]) or transliterate(x["ParticipantName"], known) or x["ParticipantName"]

    by_en = {r["clubEn"]: r["club"] for r in table}
    clubs = {r["club"]: {"stats": {}, "players": {}, "results": []} for r in table}
    for key, rows in teams:
        for x in rows:
            club = by_en.get(x["ParticipantName"])
            if club:
                clubs[club]["stats"][key] = [round(x["StatValue"], 2), x.get("Rank")]
    for key, limit in PLAYER_LISTS.items():
        rows = sorted(rows_of(player_payloads.get(key)), key=lambda x: (-x["StatValue"], x.get("MinutesPlayed") or 0))
        for x in rows:
            club = by_en.get(x.get("TeamName"))
            if club and len(clubs[club]["players"].setdefault(key, [])) < limit:
                clubs[club]["players"][key].append([name(x), round(x["StatValue"], 2), x.get("MatchesPlayed")])
        for club in clubs.values():
            club["players"].setdefault(key, [])

    results = league_results(load_records(), clubs)
    for r in table:
        fresh = results[r["club"]]
        if agrees(r, fresh):
            clubs[r["club"]]["results"] = fresh
        else:
            before = ((old.get("clubs") or {}).get(r["club"]) or {}).get("results") or []
            clubs[r["club"]]["results"] = before if agrees(r, before) else []
            print(f"[WARN] نتائج {r['club']} لا تطابق الترتيب", file=sys.stderr)
    path.write_text(json.dumps({"at": int(time.time()), "sign": sign, "clubs": clubs}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[OK] أرقام {len(clubs)} نادٍ للمقارنة")
