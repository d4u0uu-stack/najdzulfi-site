"""يسحب مقاطع @najdzulfi الجديدة من صفحة التضمين الرسمية في تيك توك (آخر 10 مقاطع) ويضعها في فقراتها.

- المقطع يدخل إذا كان وصفه يخص فقرة موجودة في videoSections (بالهاشتاق أو بصيغته المعتادة)، وغيره يُترك.
- data["clipsSeen"] أرقام كل المقاطع التي دخلت الموقع، حتى لا يرجع مقطع حذفه المشرف.
"""
import json
import re
import sys
from datetime import datetime, timezone

PROFILE = "najdzulfi"
EMBED = f"https://www.tiktok.com/embed/@{PROFILE}"
ZULFI = "الزلفي"
JUNK = re.compile("[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufe0f]")
EMOJI = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF]")
# الفقرات التي لا يُكتب هاشتاقها دائماً في الوصف
USUAL = (("#ماقبل_الـ90", r"ماقبل الـ ?90"), ("#ملخص_الطواحين", r"ملخص الطواحين"),
         ("#الموعد_الدولي", r"والراية تجمعنا|مع الأخضر"), ("#ماقبل_التوقف", r"قبل فترة التوقف"),
         ("#من_قلب_السعودية", r"^[^#|]{3,30}\.\. .*\U0001F1F8\U0001F1E6"))
MATCH_TITLES = {"#ماقبل_الـ90": ("ماقبل الـ90", "Before the 90"), "#ملخص_الطواحين": ("ملخص الطواحين", "Al-Tawaheen Highlights")}


def section_of(caption, sections):
    tags = set(re.findall(r"#\w+", caption))
    for s in sections:
        if s in tags:
            return s
    return next((s for s, pattern in USUAL if s in sections and re.search(pattern, caption, re.S)), None)


def teams_of(caption):
    for tag in re.findall(r"#(\w+)", caption):
        if tag.startswith(ZULFI + "_"):
            return ZULFI, tag[len(ZULFI) + 1:].replace("_", " ")
        if tag.endswith("_" + ZULFI):
            return tag[:-len(ZULFI) - 1].replace("_", " "), ZULFI
    return None


def title_of(caption, section, clubs_en):
    """العنوان العربي، والإنجليزي إن أمكن (الباقي يترجمه الموقع مع النشر)."""
    teams = teams_of(caption)
    if section in MATCH_TITLES and teams:
        ar, en = MATCH_TITLES[section]
        both = [clubs_en.get(t) for t in teams]
        return f"{teams[0]} x {teams[1]} | {ar}", f"{both[0]} x {both[1]} | {en}" if all(both) else ""
    text = re.sub(r"\s+", " ", re.sub(r"#\w+|\|", " ", EMOJI.sub("", caption))).strip(" .،")
    return (text[:90].rsplit(" ", 1)[0] + "…" if len(text) > 90 else text) or section.strip("#").replace("_", " "), ""


def load_profile(fetch):
    page = fetch(EMBED)
    state = json.loads(re.search(r'<script id="__FRONTITY_CONNECT_STATE__"[^>]*>(.*?)</script>', page, re.S).group(1))
    return state["source"]["data"][f"/embed/@{PROFILE}"]["videoList"]


def pull_clips(data, fetch, save_cover):
    """يرجع False إذا تعذرت قراءة تيك توك."""
    videos = data.setdefault("videos", [])
    seen = {str(x) for x in data.get("clipsSeen") or []} | {str(v["ytId"]) for v in videos if re.fullmatch(r"\d{15,22}", str(v.get("ytId") or ""))}
    try:
        clips = load_profile(fetch)
    except Exception as exc:
        print(f"[WARN] مقاطع تيك توك: {exc!r}", file=sys.stderr)
        return False
    clubs_en = {r["club"]: r.get("clubEn") for r in data.get("standings") or []}
    new = []
    for clip in clips:
        cid = str(clip.get("id") or "")
        if not re.fullmatch(r"\d{15,22}", cid) or cid in seen or clip.get("privateItem"):
            continue
        caption = JUNK.sub("", str(clip.get("desc") or ""))
        section = section_of(caption, data.get("videoSections") or [])
        if not section:
            continue
        title, title_en = title_of(caption, section, clubs_en)
        thumb = ""
        for key in ("coverUrl", "originCoverUrl"):
            try:
                thumb = save_cover(clip[key])
                break
            except Exception as exc:
                print(f"[WARN] غلاف {cid}: {exc!r}", file=sys.stderr)
        new.append({"id": f"tt-{cid}", "platform": "tiktok", "ytId": cid, "rawUrl": f"https://www.tiktok.com/@{PROFILE}/video/{cid}",
                    "title": title, "category": section, "date": str(datetime.fromtimestamp(int(cid) >> 32, timezone.utc).year), "thumb": thumb})
        if title_en:
            data.setdefault("textsEn", {}).setdefault(title, title_en)
        seen.add(cid)
        print(f"[OK] مقطع جديد: {title} ({section})")
    videos[:0] = sorted(new, key=lambda v: int(v["ytId"]), reverse=True)
    data["clipsSeen"] = sorted(seen)
    return True
