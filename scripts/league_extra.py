"""أرقام كل لاعبي الدوري ومدربي الأندية: assets/ext/league.json (مقارنة اللاعبين وصانع التغريدات)."""
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor

from names_ar import known_words, transliterate

SKIP = {"_goals_and_goal_assist"}
# (اسم المصدر بلا حركات) -> العربي، لمن لا يركّبه القاموس صحيحاً
COACHES = {"José Peseiro": "جوزيه بيسيرو", "Filipe Gouveia": "فيليبي غوفيا", "Slavche Vojneski": "سلافتشي فوينسكي", "Abderrazek Chebbi": "عبدالرزاق الشابي",
           "Essa Al Mehyani": "عيسى المحياني", "Jorge Mendonça": "خورخي ميندونسا", "Nacif Beyaoui": "ناصيف البياوي", "Željko Petrović": "زيليكو بتروفيتش",
           "Rodolfo Correia": "رودولفو كوريا", "Dinko Jeličić": "دينكو يليتشيتش", "Saleh Al-Mohammadi": "صالح المحمدي", "Ian Foster": "إيان فوستر",
           "Laurent Hagist": "لوران هاغيست", "Thomas Brdarić": "توماس برداريتش", "Habib Ben Romdhane": "الحبيب بن رمضان", "Fabiano Flora": "فابيانو فلورا",
           "Bruno Pereira": "برونو بيريرا", "Ziyad Al Afar": "زياد العفر", "Maher Al Shammari": "ماهر الشمري", "Nikodimos Papavasiliou": "نيكوديموس بابافاسيليو"}


def group_of(positions):
    code = (positions or [0])[0]
    return "" if not code else "GK" if code < 30 else "DEF" if code < 60 else "MID" if code < 90 else "FWD"


def tidy(v):
    v = round(float(v), 2)
    return int(v) if v == int(v) else v


def coach_of(team):
    """المدرب الحالي ومجموع مبارياته مع النادي في الدوري. مدرب بلا مباريات يرجع بصفر."""
    now = next((m for g in (team.get("squad") or {}).get("squad") or [] if g.get("title") == "coach" for m in g.get("members") or []), None)
    if not now:
        return None
    mine = [c for c in (team.get("overview") or {}).get("coachHistory") or [] if c.get("id") == now["id"]]
    w, d, l = (sum(int(c.get(k) or 0) for c in mine) for k in ("win", "draw", "loss"))
    return {"en": now["name"], "id": now["id"], "w": w, "d": d, "l": l, "since": mine[0]["season"] if mine else ""}


def update_league(data, path, payloads, team_ids, fetch_text, extract_next_data):
    names = json.loads((path.parent.parent.parent / "names.json").read_text(encoding="utf-8"))
    known = known_words(names)
    ours = {str(p["fotmobId"]): f"{p['first']} {p['last']}".strip() for p in data["players"] if p.get("fotmobId")}
    club = {str(r["clubEn"]): r["club"] for r in data.get("standings") or []}
    arabic = lambda pid, en: ours.get(str(pid)) or names.get(en) or transliterate(en, known) or en
    people = {}
    for key, payload in payloads.items():
        if key in SKIP:
            continue
        for x in (y for top in payload.get("TopLists") or [] for y in top.get("StatList") or []):
            if x.get("StatValue") is None or x.get("TeamName") not in club:
                continue
            pid = str(x.get("ParticiantId") or x.get("ParticipantId"))
            p = people.setdefault(pid, {"i": pid, "n": arabic(pid, x["ParticipantName"]), "c": club[x["TeamName"]], "g": group_of(x.get("Positions")),
                                        "m": x.get("MatchesPlayed") or 0, "min": x.get("MinutesPlayed") or 0, "s": {}})
            p["m"], p["min"] = max(p["m"], x.get("MatchesPlayed") or 0), max(p["min"], x.get("MinutesPlayed") or 0)
            p["s"][key] = tidy(x["StatValue"])
    if len(people) < 100:
        print("[WARN] أرقام لاعبي الدوري ناقصة — نبقي السابقة", file=sys.stderr)
        return

    try:
        old = json.loads(path.read_text(encoding="utf-8")).get("coaches") or {}
    except Exception:
        old = {}

    def coach(item):
        en, tid = item
        try:
            fb = extract_next_data(fetch_text(f"https://www.fotmob.com/teams/{tid}/overview", retries=1))["props"]["pageProps"]["fallback"]
            c = coach_of(fb[next(k for k in fb if k.startswith("team-"))])
        except Exception:
            c = None
        if not c:
            return club[en], old.get(club[en])
        c["n"] = COACHES.get(c["en"]) or arabic("", c["en"])
        return club[en], c

    with ThreadPoolExecutor(4) as pool:
        coaches = {k: v for k, v in pool.map(coach, [(e, i) for e, i in team_ids.items() if e in club]) if v}
    rows = sorted(people.values(), key=lambda p: (p["c"], -p["min"]))
    path.write_text(json.dumps({"players": rows, "coaches": coaches}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[OK] أرقام {len(rows)} لاعب في الدوري و{len(coaches)} مدرب")


def update_coach_seasons(data, team):
    """سجل المدرب موسماً بموسم من صفحة الفريق."""
    for p in data["players"]:
        if p.get("group") != "الجهاز الفني" or not p.get("fotmobId"):
            continue
        rows = [c for c in (team or []) if str(c.get("id")) == str(p["fotmobId"])]
        out = []
        for c in rows:
            n = c["win"] + c["draw"] + c["loss"]
            if n:
                out.append({"season": c["season"], "league": "دوري الدرجة الأولى السعودي" if c.get("leagueId") == 10721 else c.get("leagueName"), "leagueEn": c.get("leagueName"),
                            "win": c["win"], "draw": c["draw"], "loss": c["loss"], "matches": n, "pointsPerGame": round((c["win"] * 3 + c["draw"]) / n, 2), "winPct": round(100 * c["win"] / n)})
        if not out or sum(x["matches"] for x in out) < sum(x.get("matches", 0) for x in p.get("coachHistory") or []):
            continue
        p["coachHistory"] = out
        if isinstance(data.get("coach"), dict) and str(data["coach"].get("id")) == str(p["fotmobId"]):
            data["coach"]["history"] = out
        x = out[-1]
        p["stats"] = f"نسبة الفوز {x['winPct']}% | {x['win']} ف · {x['draw']} ت · {x['loss']} خ"
        p["statsEn"] = f"Win rate {x['winPct']}% | {x['win']}W · {x['draw']}D · {x['loss']}L"
        # النبذة الآلية القديمة كانت تتجمد على أرقام قديمة؛ الأرقام الآن في سجله
        if re.search(r"حقق هذا الموسم \d+", str(p.get("bio") or "")):
            p["bio"], p["bioEn"] = "المدير الفني للفريق الأول بنادي الزلفي.", "Head Coach of Al-Zulfi FC."
