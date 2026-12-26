"""أندية اللاعب السابقة وألقابه، من 365Scores (بالعربي) ويكمّلها FotMob. تُجلب مرة واحدة لكل لاعب جديد."""
import json
import sys

from names_ar import API

ZULFI = "الزلفي"
CLUBS = {"Al Arabi": "العربي", "Al Jeel": "الجيل", "Al Ain": "العين", "Al Safa": "الصفا", "Al-Faisaly": "الفيصلي", "Al Riyadh": "الرياض", "Al Hazem": "الحزم",
         "Al Jabalain": "الجبلين", "Al-Taawoun": "التعاون", "Jeddah": "جدة", "Hajer": "هجر", "Abha": "أبها", "Al-Wehda": "الوحدة", "Al Shabab": "الشباب",
         "Neom SC": "نيوم", "Al Ahli": "الأهلي", "Al Ittihad": "الاتحاد", "Al Hilal": "الهلال", "Al Fateh FC": "الفتح", "Ohod": "أحد", "Al-Fayha": "الفيحاء",
         "Al Bukayriyah": "البكيرية", "Al Akhdoud": "الأخدود", "Al Qadsiah": "القادسية", "Al-Raed": "الرائد", "Al-Orobah FC": "العروبة", "Al Taee": "الطائي",
         "Al-Adalah": "العدالة", "Al Najma": "النجمة", "Damac FC": "ضمك", "Al-Zulfi": ZULFI, "Manisa Futbol Kulübü": "مانيسا", "Stade Malien": "ستاد ماليان",
         "CSM Ceahlăul Piatra Neamţ": "تشاهلاول بياترا نيامتس", "CFR Cluj": "كلوج"}
LEAGUES = {"King's Cup": "كأس الملك", "Saudi First Division": "دوري الدرجة الأولى السعودي", "Saudi Pro League": "الدوري السعودي", "Super Cup": "كأس السوبر السعودي",
           "Crown Prince Cup": "كأس ولي العهد"}
short = lambda s: s if len(s) < 9 else f"{s[:4]}/{s[7:9]}"


def from_365(athlete_id, fetch, lang=27):
    q = json.loads(fetch(f"{API}/web/athletes/?appTypeId=5&langId={lang}&timezoneName=Asia/Riyadh&userCountryId=2&athletes={athlete_id}&fullDetails=true", 1))
    clubs = {c["id"]: c["name"] for c in q.get("competitors") or []}
    a = (q.get("athletes") or [{}])[0]
    moves = [(str(t.get("date"))[:7], clubs[t["competitorId"]].strip(), t["competitorId"]) for t in a.get("transfers") or [] if t.get("competitorId") in clubs]
    wins = [(t["name"].strip(), r["title"], r["secondaryTitle"]) for c in (a.get("trophies") or {}).get("categories") or [] for t in c.get("trophies") or []
            for r in (t.get("stats") or {}).get("rows") or [] if r.get("title") and r.get("secondaryTitle")]
    return moves, wins


def from_fotmob(pid, fetch, next_data):
    page = next_data(fetch(f"https://www.fotmob.com/players/{pid}", 1))["props"]["pageProps"]
    d = page.get("data") or page
    items = (((d.get("careerHistory") or {}).get("careerItems") or {}).get("senior") or {}).get("teamEntries") or []
    moves = [((t.get("startDate") or "")[:7], CLUBS.get(t["team"]), (t.get("endDate") or "")[:7]) for t in items]
    wins = [(LEAGUES[l["leagueName"]], CLUBS.get(c["teamName"], ""), s) for c in (d.get("trophies") or {}).get("playerTrophies") or []
            for l in c.get("tournaments") or [] if l["leagueName"] in LEAGUES for s in l.get("seasonsWon") or []]
    return [m for m in moves if m[0] and m[1] and m[0] != m[2]], wins


def months(ym):
    return int(ym[:4]) * 12 + int(ym[5:7])


def build(moves, extra):
    """يدمج المصدرين: 365 هو الأساس، ونضيف من FotMob ما لا يقابله انتقال قريب."""
    rows = [(m[0], m[1]) for m in moves]
    for day, club, end in extra:
        same = [r for r in rows if r[1] == club]
        near = [r for r in rows if abs(months(r[0]) - months(day)) <= 2]
        if near or any(months(r[0]) <= months(day) for r in same if not any(months(r[0]) < months(o[0]) <= months(day) for o in rows if o[1] != club)):
            continue
        rows.append((day, club))
    rows.sort(key=lambda r: r[0], reverse=True)
    left = lambda day, club: next((e for d, c, e in extra if c == club and e and abs(months(d) - months(day)) <= 2), "")  # خرج قبل ناديه التالي بفترة
    out = []
    for i, (day, club) in enumerate(rows):
        until = rows[i - 1][0] if i else ""
        if until and until == day:  # انتقال وإعارة في نفس الشهر
            continue
        if out and out[-1]["club"] == club:
            out[-1]["from"] = day
        else:
            gone = left(day, club)
            out.append({"club": club, "from": day, "to": gone if gone and (not until or gone < until) and club != ZULFI else until})
    return out


def rows_for_page(items):
    out = []
    for x in items:
        a, b = x["from"][:4], x["to"][:4] if x["to"] else ""
        out.append({"club": x["club"], "period": f"{a} - الآن" if not b else a if a == b else f"{a} - {b}"})
    return out


def fill_careers(data, fetch, next_data, limit=6):
    for p in data["players"]:
        if p.get("group") == "الجهاز الفني" or p.get("career") is not None or limit <= 0:
            continue
        limit -= 1
        moves, wins, extra, wins2 = [], [], [], []
        try:
            if str(p["id"]).startswith("p365-"):
                moves, wins = from_365(p["id"][5:], fetch)
            if p.get("fotmobId"):
                extra, wins2 = from_fotmob(p["fotmobId"], fetch, next_data)
        except Exception as exc:
            print(f"[WARN] مسيرة {p.get('last')}: {exc!r}", file=sys.stderr)
            continue
        p["career"] = rows_for_page(build(moves, extra)) or [{"club": ZULFI, "period": f"{str(p.get('joined') or '')[:4]} - الآن"}]
        seen, out = set(), []
        for title, club, season in wins + wins2:
            key = (club, season[:4])
            if key in seen:
                continue
            seen.add(key)
            out.append({"title": f"{title} ({club})" if club else title, "season": short(season)})
        p["trophies"] = p.get("trophies") or out
        print(f"[OK] مسيرة {p.get('first')} {p.get('last')}: {len(p['career'])} نادٍ، {len(p['trophies'])} لقب")
