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
FRESH = 30 * 86400  # القيمة السوقية تتغير، فنحدّثها كل شهر


def clear_white(px, w, h):
    """يفرّغ الخلفية البيضاء المتصلة بأعلى الصورة وجانبيها. px قائمة (r,g,b,a)، ويرجع None إذا ما فيه خلفية بيضاء أو وصل التفريغ لجسم اللاعب."""
    white = lambda i: px[i][3] > 250 and min(px[i][:3]) >= 244
    if not all(white(i) for i in (2 * w + 2, 3 * w - 3, h // 3 * w + 2, h // 3 * w + w - 3)):
        return None
    todo = [i for i in [*range(w), *(y * w + x for y in range(h * 2 // 3) for x in (0, w - 1))] if white(i)]
    gone = set(todo)
    while todo:
        i = todo.pop()
        for j in ((i - 1) if i % w else -1, (i + 1) if (i + 1) % w else -1, i - w, i + w):
            if 0 <= j < w * h and j not in gone and white(j):
                gone.add(j)
                todo.append(j)
    if any(y * w + w // 2 in gone for y in range(h // 2, h)) or len(gone) > w * h * .7:
        return None
    out = [(*p[:3], 0) if i in gone else p for i, p in enumerate(px)]
    for i in range(w * h):  # الحافة الفاتحة حول اللاعب تخف تدريجيًا بدل خط أبيض
        if i not in gone and any(j in gone for j in (i - 1, i + 1, i - w, i + w)):
            out[i] = (*px[i][:3], max(0, min(255, (255 - min(px[i][:3])) * 3)))
    return out


def small(raw, player=False):
    from PIL import Image
    im = Image.open(io.BytesIO(raw)).convert("RGBA")
    im.thumbnail((192, 192))
    px = player and clear_white(list(im.getdata()), *im.size)
    if px:
        im.putdata(px)
    out = io.BytesIO()
    im.save(out, "WEBP", quality=82, method=6)
    return out.getvalue()


def player_facts(pid, fetch, next_data):
    """تاريخ الميلاد، ورمز الجنسية، وفترات اللاعب مع الزلفي، والطول بالسنتيمتر، والقيمة السوقية باليورو (0 إذا ما هي متوفرة)."""
    page = next_data(fetch(f"https://www.fotmob.com/players/{pid}", 1))["props"]["pageProps"]
    d = page.get("data") or page
    born = ((d.get("birthDate") or {}).get("utcTime") or "")[:10]
    nat = next((x.get("countryCode") for x in d.get("playerInformation") or [] if x.get("countryCode")), "") or ""
    num = {x.get("translationKey"): (x.get("value") or {}).get("numberValue") for x in d.get("playerInformation") or []}
    tall, worth = (int(v) if isinstance(v, (int, float)) and v > 0 else 0 for v in (num.get("height_sentencecase") or num.get("height"), num.get("transfer_value")))
    items = (((d.get("careerHistory") or {}).get("careerItems") or {}).get("senior") or {}).get("teamEntries") or []
    return born, nat, [[(t.get("startDate") or "")[:4], (t.get("endDate") or "")[:4]] for t in items if t.get("team") in ZULFI_EN and t.get("startDate")], tall, worth


FACE_SCALE = 1.12  # مربع الكشف هنا أكبر قليلًا من مقاسات الصور المحفوظة
FACE_SHIFT = .022  # ومنتصفه أعلى قليلًا


def small_squad_photos(data, root):
    """نسخة خفيفة من صورة كل لاعب عندنا لصفحة التشكيلة: assets/ext/p-<اسم الصورة>.jpg"""
    for p in data.get("players") or []:
        src = root / str(p.get("photo") or "").split("?")[0].removeprefix("./").lstrip("/")
        out = root / "assets" / "ext" / f"p-{src.stem}.jpg"
        if src.parent.name != "uploads" or not src.is_file() or out.exists():
            continue
        try:
            from PIL import Image
            im = Image.open(src).convert("RGB")
            im.thumbnail((300, 375))
            im.save(out, "JPEG", quality=80, optimize=True)
        except Exception as exc:
            print(f"[WARN] صورة مصغرة {src.name}: {exc!r}", file=sys.stderr)
    squad_faces(data, root)


def squad_faces(data, root):
    """مكان الوجه في كل صورة لاعب جديدة: assets/ext/faces.json، حتى تطلع الوجوه بنفس المستوى والحجم في التصاميم."""
    path = root / "assets" / "ext" / "faces.json"
    try:
        faces = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        faces = {}
    photos = [root / str(p.get("photo") or "").split("?")[0].removeprefix("./").lstrip("/") for p in data.get("players") or []]
    todo = [f for f in photos if f.parent.name == "uploads" and f.is_file() and f.stem not in faces]
    if not todo:
        return
    try:
        import cv2
        finder = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    except Exception as exc:
        print(f"[WARN] مكان الوجه: {exc!r}", file=sys.stderr)
        return
    for f in todo:
        im = cv2.imread(str(f), cv2.IMREAD_GRAYSCALE)
        if im is None:
            continue
        h, w = im.shape
        found = [b for b in finder.detectMultiScale(im, 1.05, 6, minSize=(w // 8, w // 8)) if b[1] + b[3] / 2 < h * .6]
        if len(found):
            x, y, bw, bh = max(found, key=lambda b: b[2])
            faces[f.stem] = [round(float(x + bw / 2) / w, 3), round(float(y + bh / 2) / h + FACE_SHIFT, 3), round(float(bh) / h / FACE_SCALE, 3)]
            print("مكان الوجه", f.name, faces[f.stem])
    path.write_text(json.dumps(faces, separators=(",", ":")), encoding="utf-8")


def update_people(ext, fetch, fetch_image, next_data, limit=40, extra=()):
    """extra: أرقام لاعبين ظهروا في تشكيلات مبارياتنا وليسوا في قوائم إحصائيات الدوري."""
    path, now = ext / "people.json", int(time.time())
    try:
        people = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        people = {}
    players = json.loads((ext / "league.json").read_text(encoding="utf-8"))["players"]

    stale = lambda me: "z" not in me or "b" not in me or now - me.get("t", 0) > FRESH

    def grab(pid):
        me = dict(people.get(pid) or {})
        try:
            if stale(me):
                me["b"], me["n"], me["z"], me["h"], me["v"] = player_facts(pid, fetch, next_data)
                me["t"] = now
            if not me.get("ph") and now - me.get("no", 0) > RETRY:
                try:
                    raw, _ = fetch_image(PHOTO.format(pid))
                    (ext / f"f-{pid}.webp").write_bytes(small(raw, True))
                    me["ph"] = 1
                except urllib.error.HTTPError as exc:
                    if exc.code not in (403, 404):
                        raise
                    me["no"] = now
        except Exception as exc:
            print(f"[WARN] لاعب {pid}: {exc!r}", file=sys.stderr)
        return pid, me

    ids = list(dict.fromkeys([p["i"] for p in players] + list(extra)))
    todo = [i for i in ids if stale(people.get(i, {})) or (not people[i].get("ph") and now - people[i].get("no", 0) > RETRY)][:limit]
    if not todo:
        return
    with ThreadPoolExecutor(4) as pool:
        people.update({k: v for k, v in pool.map(grab, todo) if v})
    path.write_text(json.dumps(people, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    print(f"[OK] صور ومسيرة {len(todo)} لاعب من الدوري، المجموع {len(people)}")
