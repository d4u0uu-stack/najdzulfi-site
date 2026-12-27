"""صور لاعبي الدوري وأعمارهم وجنسياتهم ومن سبق له تمثيل الزلفي منهم: assets/ext/people.json وصور f-*.webp.
كل لاعب يُجلب مرة واحدة، والجدد يُكمَّلون على دفعات مع التحديث كل ساعة."""
import io
import json
import sys
import time
import urllib.error
from concurrent.futures import ThreadPoolExecutor

ZULFI_EN = {"Al-Zulfi", "Al Zulfi", "Al-Zulfi SC", "Al Zulfi SC"}
PHOTO = "https://images.fotmob.com/image_resources/playerimages/{}.png"
RETRY = 45 * 86400  # من لا صورة له نعيد السؤال عنه بعد شهر ونصف


def small(raw):
    from PIL import Image
    im = Image.open(io.BytesIO(raw)).convert("RGBA")
    im.thumbnail((192, 192))
    out = io.BytesIO()
    im.save(out, "WEBP", quality=82, method=6)
    return out.getvalue()


def player_facts(pid, fetch, next_data):
    """تاريخ الميلاد، ورمز الجنسية، وفترات اللاعب مع الزلفي."""
    page = next_data(fetch(f"https://www.fotmob.com/players/{pid}", 1))["props"]["pageProps"]
    d = page.get("data") or page
    born = ((d.get("birthDate") or {}).get("utcTime") or "")[:10]
    nat = next((x.get("countryCode") for x in d.get("playerInformation") or [] if x.get("countryCode")), "") or ""
    items = (((d.get("careerHistory") or {}).get("careerItems") or {}).get("senior") or {}).get("teamEntries") or []
    return born, nat, [[(t.get("startDate") or "")[:4], (t.get("endDate") or "")[:4]] for t in items if t.get("team") in ZULFI_EN and t.get("startDate")]


def update_people(ext, fetch, fetch_image, next_data, limit=40):
    path, now = ext / "people.json", int(time.time())
    try:
        people = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        people = {}
    players = json.loads((ext / "league.json").read_text(encoding="utf-8"))["players"]

    def grab(pid):
        me = dict(people.get(pid) or {})
        try:
            if "z" not in me or "b" not in me:
                me["b"], me["n"], me["z"] = player_facts(pid, fetch, next_data)
            if not me.get("ph"):
                try:
                    raw, _ = fetch_image(PHOTO.format(pid))
                    (ext / f"f-{pid}.webp").write_bytes(small(raw))
                    me["ph"] = 1
                except urllib.error.HTTPError as exc:
                    if exc.code not in (403, 404):
                        raise
                    me["no"] = now
        except Exception as exc:
            print(f"[WARN] لاعب {pid}: {exc!r}", file=sys.stderr)
        return pid, me

    todo = [p["i"] for p in players if "z" not in people.get(p["i"], {}) or "b" not in people[p["i"]] or (not people[p["i"]].get("ph") and now - people[p["i"]].get("no", 0) > RETRY)][:limit]
    if not todo:
        return
    with ThreadPoolExecutor(4) as pool:
        people.update({k: v for k, v in pool.map(grab, todo) if v})
    path.write_text(json.dumps(people, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    print(f"[OK] صور ومسيرة {len(todo)} لاعب من الدوري، المجموع {len(people)}")
