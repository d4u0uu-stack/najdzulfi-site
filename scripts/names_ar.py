"""الأسماء العربية للاعبي الخصوم ومدربيهم.

تُحفظ في names.json = {الاسم الإنجليزي: الاسم العربي}، والموقع يختار حسب اللغة. يمكن تصحيح أي اسم فيه يدوياً.
المصدر 365Scores بالعربي (يُطابق برقم القميص والفريق في نفس المباراة)، وما لا يوجد فيه
يُركَّب من مقاطع الأسماء المحفوظة (عبدالله، القحطاني...).
"""
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

API = "https://webws.365scores.com"
QUERY = "appTypeId=5&langId=27&timezoneName=Asia/Riyadh&userCountryId=1"
ZULFI_365 = 19111
NAMES_PATH = Path(__file__).resolve().parent.parent / "names.json"
ARABIC = re.compile(r"[\u0600-\u06FF]")


def plain(text):
    text = unicodedata.normalize("NFKD", str(text)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z ]+", " ", text.replace("-", " ").replace("'", "")).split()


SKELETON = {"ا": "", "أ": "", "إ": "", "آ": "", "ع": "", "ء": "", "ئ": "", "ؤ": "", "ى": "", "ة": "", "ه": "h", "و": "",
            "ي": "", "ب": "b", "پ": "b", "ت": "t", "ث": "t", "ج": "j", "ح": "h", "خ": "k", "د": "d", "ذ": "d", "ر": "r",
            "ز": "z", "س": "s", "ش": "s", "ص": "s", "ض": "d", "ط": "t", "ظ": "z", "غ": "g", "ف": "f", "ق": "k",
            "ك": "k", "ل": "l", "م": "m", "ن": "n", "ڤ": "f", "چ": "j"}


def bones_ar(text):
    return re.sub(r"(.)\1+", r"\1", "".join(SKELETON.get(c, "") for c in text)).replace("h", "")


def bones_en(text):
    t = "".join(w for w in plain(text))
    for a, b in (("sh", "s"), ("ch", "s"), ("th", "t"), ("dh", "d"), ("kh", "k"), ("gh", "g"), ("ph", "f"), ("ck", "k"),
                 ("q", "k"), ("c", "k"), ("v", "f"), ("p", "b"), ("x", "ks")):
        t = t.replace(a, b)
    return re.sub(r"(.)\1+", r"\1", re.sub(r"[aeiouywh]", "", t))


def alike(en, ar):
    """تشابه هيكل الحروف (0-1) حتى لا نقبل اسماً بسبب تطابق الرقم وحده."""
    import difflib
    return difflib.SequenceMatcher(None, bones_en(en), bones_ar(ar)).ratio()


def known_words(names):
    """{مقطع إنجليزي: مقطع عربي} من الأسماء المحفوظة المتطابقة كلمة بكلمة."""
    votes = defaultdict(Counter)
    for en, ar in names.items():
        a = [w for w in plain(en) if w not in ("al", "el")]
        b = ar.replace("عبد ال", "عبدال").split()
        if len(a) == len(b):
            for x, y in zip(a, b):
                y = y[2:] if y.startswith("ال") and len(y) > 4 else y
                if alike(x, y) >= 0.7:
                    votes[x][y] += 1
    return {k: v.most_common(1)[0][0] for k, v in votes.items()}


def transliterate(name, known):
    words = plain(name)
    out, article = [], False
    for w in words:
        if w in ("al", "el") and len(words) > 1:
            article = True
            continue
        ar = known.get(w)
        if not ar:
            return None
        out.append(("ال" if article and not ar.startswith("ال") else "") + ar)
        article = False
    return " ".join(out) or None


def match_people(row):
    """[(الجهة, الرقم, الاسم)] لكل اسم غير عربي في المباراة."""
    lu, out = row.get("matchLineups") or {}, []
    for side in ("home", "away"):
        for x in (lu.get(side) or []) + (lu.get(side + "Subs") or []):
            out.append((side, x.get("num"), x.get("name")))
        out.append((side, None, lu.get(side + "Coach")))
    for ev in row.get("matchEvents") or []:
        out += [(ev["side"], None, ev.get(k)) for k in ("name", "out", "assist")]
    out.append((None, None, row.get("potm")))
    return [(s, n, t) for s, n, t in out if t and not ARABIC.search(t)]


def games_365(fetch, oldest):
    """{التاريخ: رقم المباراة} لمباريات الزلفي المنتهية حتى تاريخ oldest."""
    out, url = {}, f"/web/games/results/?{QUERY}&competitors={ZULFI_365}"
    for _ in range(40):
        page = json.loads(fetch(API + url))
        for g in page.get("games") or []:
            out[g["startTime"][:10]] = g["id"]
        nxt = (page.get("paging") or {}).get("previousPage")
        if not page.get("games") or not nxt or min(out) <= oldest:
            break
        url = nxt if "appTypeId" in nxt else nxt + "&appTypeId=5&timezoneName=Asia/Riyadh"
    return out


def update_names(data, fetch, parse_date):
    names = json.loads(NAMES_PATH.read_text(encoding="utf-8")) if NAMES_PATH.exists() else {}
    rows = {}
    for r in (data.get("results") or []) + [x for v in (data.get("resultsBySeason") or {}).values() for x in v]:
        d = parse_date(r.get("date"))
        if d and any(t not in names for _, _, t in match_people(r)):
            rows[d.isoformat()] = r
    if not rows:
        return
    votes = defaultdict(Counter)
    try:
        ids = games_365(fetch, min(rows))
        todo = [(rows[d], ids[d]) for d in rows if d in ids]
        with ThreadPoolExecutor(3) as pool:
            games = list(pool.map(lambda x: json.loads(fetch(f"{API}/web/game/?{QUERY}&gameId={x[1]}"))["game"], todo))
    except Exception as exc:
        print(f"[WARN] الأسماء العربية: {exc!r}", file=sys.stderr)
        todo, games = [], []
    for (row, _), game in zip(todo, games):
        side_of = {(game.get(s + "Competitor") or {}).get("id"): s for s in ("home", "away")}
        members = [(side_of.get(m.get("competitorId")), str(m.get("jerseyNumber")), " ".join(m["name"].split()))
                   for m in game.get("members") or [] if m.get("name") and ARABIC.search(m["name"])]
        for side, num, name in match_people(row):
            # رقم القميص نفسه يكفيه تشابه معقول، وبدونه نطلب تطابقاً شبه تام
            best = max(((alike(name, ar) + (0.25 if num and num == n else 0), ar) for s, n, ar in members
                        if not side or s == side), default=(0, ""))
            if best[0] >= 0.92:
                votes[name][best[1]] += 1
    missing, known, before = set(), known_words(names), len(names)
    for row in rows.values():
        for _, _, name in match_people(row):
            if name in names:
                continue
            ar = votes[name].most_common(1)[0][0] if votes.get(name) else transliterate(name, known)
            if ar:
                names[name] = ar
            else:
                missing.add(name)
    if len(names) > before:
        NAMES_PATH.write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=0), encoding="utf-8")
    print(f"[OK] الأسماء العربية: {len(names)}" + (f" — بلا تعريب: {sorted(missing)}" if missing else ""))
