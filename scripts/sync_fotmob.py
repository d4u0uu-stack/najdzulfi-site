#!/usr/bin/env python3
"""Sync Saudi First Division (Yelo League) standings and Al-Zulfi squad/stats from FotMob."""

import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path

LEAGUE_ID = 10721
TEAM_ID = 1699506
ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data.json"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "en-GB,en;q=0.9,ar;q=0.8",
    "Referer": f"https://www.fotmob.com/en-GB/leagues/{LEAGUE_ID}/table/saudi-first-division",
}

CLUB_AR_MAP = {
    "Al-Zulfi": "الزلفي",
    "Al Zulfi": "الزلفي",
    "Al-Ula": "العلا",
    "Al Ula": "العلا",
    "Al-Jabalain": "الجبلين",
    "Al Jabalain": "الجبلين",
    "Al-Wehda": "الوحدة",
    "Al Wehda": "الوحدة",
    "Al-Najma": "النجمة",
    "Al Najma": "النجمة",
    "Al-Anwar": "الأنوار",
    "Al Anwar": "الأنوار",
    "Damac": "ضمك",
    "Al-Raed": "الرائد",
    "Al Raed": "الرائد",
    "Al-Okhdood": "الأخدود",
    "Al Okhdood": "الأخدود",
    "Al-Adalah": "العدالة",
    "Al Adalah": "العدالة",
    "Al-Jeel": "الجيل",
    "Al Jeel": "الجيل",
    "Al-Saqer": "الصقر",
    "Al Saqer": "الصقر",
    "Jeddah": "جدة",
    "Al-Jandal": "الجندل",
    "Al Jandal": "الجندل",
    "Abha": "أبها",
    "Al-Bukiryah": "البكيرية",
    "Al Bukiryah": "البكيرية",
    "Al-Bukayriyah": "البكيرية",
    "Al-Arabi": "العربي",
    "Al Arabi": "العربي",
    "Al-Ain": "العين",
    "Al Ain": "العين",
    "Al-Safa": "الصفا",
    "Al Safa": "الصفا",
    "Al-Batin": "الباطن",
    "Al Batin": "الباطن",
    "Al-Jubail": "الجبيل",
    "Al Jubail": "الجبيل",
    "Al-Hazem": "الحزم",
    "Al Hazem": "الحزم",
    "Al-Tai": "الطائي",
    "Al Tai": "الطائي",
    "Al-Faisaly": "الفيصلي",
    "Al Faisaly": "الفيصلي",
    "NEOM": "نيوم",
    "Ohod": "أحد",
    "Al-Qadsiah": "القادسية",
    "Al-Orobah": "العروبة",
}

GROUP_AR_MAP = {
    "goalkeepers": "حراسة المرمى",
    "keeper": "حراسة المرمى",
    "defenders": "خط الدفاع",
    "defender": "خط الدفاع",
    "midfielders": "خط الوسط",
    "midfielder": "خط الوسط",
    "attackers": "خط الهجوم",
    "attacker": "خط الهجوم",
    "forwards": "خط الهجوم",
    "coach": "الجهاز الفني",
}

POS_AR_MAP = {
    "goalkeepers": "حراسة المرمى",
    "keeper": "حراسة المرمى",
    "defenders": "مدافع",
    "defender": "مدافع",
    "midfielders": "وسط",
    "midfielder": "وسط",
    "attackers": "مهاجم",
    "attacker": "مهاجم",
    "forwards": "مهاجم",
    "coach": "المدير الفني",
}


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def team_logo_url(tid) -> str:
    if not tid:
        return ""
    return f"https://images.fotmob.com/image_resources/logo/teamlogo/{tid}.png"


def extract_standings(league_data: dict) -> list:
    tables = league_data.get("table") or []
    rows = []
    for tbl in tables:
        data_obj = tbl.get("data") or {}
        table_inner = data_obj.get("table") or {}
        all_rows = table_inner.get("all") or []
        if all_rows:
            rows = all_rows
            break
    if not rows:
        return []

    form_map = {}
    for tbl in tables:
        tf = tbl.get("teamForm") or {}
        if isinstance(tf, dict):
            form_map.update(tf)

    standings = []
    for r in rows:
        tid = r.get("id")
        en_name = (r.get("name") or "").strip()
        ar_name = CLUB_AR_MAP.get(en_name, en_name)
        scores_str = str(r.get("scoresStr") or "0-0")
        parts = re.split(r"\s*[-:]\s*", scores_str)
        gf = int(parts[0]) if len(parts) >= 2 and parts[0].isdigit() else 0
        ga = int(parts[1]) if len(parts) >= 2 and parts[1].isdigit() else 0
        gd = r.get("goalConDiff")
        if gd is None:
            gd = gf - ga

        raw_form = form_map.get(str(tid)) or []
        form = []
        for item in raw_form[-5:]:
            res = str(item.get("resultString") or item.get("result") or "").upper()
            if res in ("W", "D", "L"):
                form.append(res)
            elif res == "1":
                form.append("W")
            elif res == "0":
                form.append("D")
            elif res == "-1":
                form.append("L")

        standings.append({
            "pos": int(r.get("idx") or len(standings) + 1),
            "club": ar_name,
            "clubEn": en_name,
            "fotmobId": tid,
            "logo": team_logo_url(tid),
            "isZulfi": (tid == TEAM_ID) or (ar_name == "الزلفي"),
            "p": int(r.get("played") or 0),
            "w": int(r.get("wins") or 0),
            "d": int(r.get("draws") or 0),
            "l": int(r.get("losses") or 0),
            "gf": gf,
            "ga": ga,
            "gd": int(gd),
            "pts": int(r.get("pts") or 0),
            "form": form,
        })
    return standings


def norm_name(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def merge_squad_stats(existing_players: list, team_data: dict) -> tuple[list, int]:
    squad_sections = (team_data.get("squad") or {}).get("squad") or []
    if not squad_sections:
        return existing_players, 0

    by_fotmob_id = {}
    by_en_name = {}
    for p in existing_players:
        if p.get("fotmobId"):
            by_fotmob_id[str(p["fotmobId"])] = p
        en_full = norm_name(f"{p.get('firstEn','')} {p.get('lastEn','')}")
        if en_full:
            by_en_name[en_full] = p

    updated_count = 0
    for sec in squad_sections:
        title_key = (sec.get("title") or "").strip().lower()
        group_ar = GROUP_AR_MAP.get(title_key, "خط الوسط")
        pos_ar = POS_AR_MAP.get(title_key, "لاعب")
        for member in sec.get("members") or []:
            mid = member.get("id")
            en_name = (member.get("name") or "").strip()
            if not mid or not en_name:
                continue
            target = by_fotmob_id.get(str(mid)) or by_en_name.get(norm_name(en_name))
            goals = member.get("goals")
            assists = member.get("assists")
            rating = member.get("rating")
            jersey = member.get("shirtNumber")
            age = member.get("age")

            if target is not None:
                target["fotmobId"] = mid
                if jersey is not None and str(jersey).strip() != "":
                    target["num"] = str(jersey)
                if goals is not None:
                    try:
                        target["goals"] = int(goals)
                    except (TypeError, ValueError):
                        pass
                if assists is not None:
                    try:
                        target["assists"] = int(assists)
                    except (TypeError, ValueError):
                        pass
                if age:
                    try:
                        target["age"] = int(age)
                    except (TypeError, ValueError):
                        pass
                if rating is not None:
                    try:
                        target["rating"] = f"{float(rating):.2f}"
                    except (TypeError, ValueError):
                        pass

                # Build clean Arabic/English stats string
                ar_parts = []
                en_parts = []
                if age:
                    ar_parts.append(f"العمر: {age} سنة")
                    en_parts.append(f"Age: {age}")
                if goals is not None and int(goals) > 0:
                    ar_parts.append(f"{goals} أهداف" if int(goals) != 1 else "1 هدف")
                    en_parts.append(f"{goals}G")
                if assists is not None and int(assists) > 0:
                    ar_parts.append(f"{assists} صناعة")
                    en_parts.append(f"{assists}A")
                if rating is not None:
                    try:
                        r_str = f"{float(rating):.2f}"
                        ar_parts.append(f"تقييم {r_str}")
                        en_parts.append(f"Rating {r_str}")
                    except (TypeError, ValueError):
                        pass
                if ar_parts:
                    target["stats"] = " | ".join(ar_parts)
                    target["statsEn"] = " | ".join(en_parts)

                # NEVER overwrite custom local or uploaded photos
                cur_photo = str(target.get("photo") or "")
                is_custom = cur_photo.startswith("data:") or cur_photo.startswith("./assets/")
                if not is_custom and not cur_photo:
                    target["photo"] = f"https://images.fotmob.com/image_resources/playerimages/{mid}.png"

                updated_count += 1
            else:
                parts = en_name.split()
                first_en = parts[0]
                last_en = " ".join(parts[1:]) if len(parts) > 1 else ""
                if title_key == "coach":
                    continue
                new_p = {
                    "id": f"pfm-{mid}",
                    "fotmobId": mid,
                    "num": str(jersey) if jersey is not None else "--",
                    "first": first_en,
                    "last": last_en,
                    "firstEn": first_en,
                    "lastEn": last_en,
                    "group": group_ar,
                    "pos": pos_ar,
                    "nat": member.get("cname") or "السعودية",
                    "joined": "2025/26",
                    "rating": f"{float(rating):.2f}" if rating is not None else "0.00",
                    "stats": f"العمر: {age} سنة" if age else pos_ar,
                    "bio": f"{en_name} — لاعب الفريق الأول بنادي الزلفي.",
                    "photo": f"https://images.fotmob.com/image_resources/playerimages/{mid}.png",
                }
                existing_players.append(new_p)
                updated_count += 1

    return existing_players, updated_count


def main() -> int:
    if not DATA_PATH.exists():
        print(f"ERROR: {DATA_PATH} not found", file=sys.stderr)
        return 1

    with DATA_PATH.open("r", encoding="utf-8") as f:
        data = json.load(f)

    changed = False

    # 1. Standings from FotMob League 10721
    try:
        league_data = fetch_json(f"https://www.fotmob.com/api/leagues?id={LEAGUE_ID}&ccode3=SAU")
        standings = extract_standings(league_data)
        if standings:
            data["standings"] = standings
            data.setdefault("standingsBySeason", {})
            data["standingsBySeason"]["2026/27"] = standings
            changed = True
            print(f"[OK] Standings updated from FotMob ({len(standings)} teams)")
        else:
            print("[WARN] FotMob standings response had no rows")
    except Exception as exc:
        print(f"[WARN] Could not fetch FotMob league standings: {exc}", file=sys.stderr)

    # 2. Squad & player stats from FotMob Team 1699506
    try:
        team_data = fetch_json(f"https://www.fotmob.com/api/teams?id={TEAM_ID}&ccode3=SAU")
        players, count = merge_squad_stats(data.get("players") or [], team_data)
        if count > 0:
            data["players"] = players
            changed = True
            print(f"[OK] Player stats merged from FotMob ({count} players updated/checked)")
        else:
            print("[WARN] FotMob team response had no squad members")
    except Exception as exc:
        print(f"[WARN] Could not fetch FotMob team stats: {exc}", file=sys.stderr)

    if changed:
        data["_updatedAt"] = int(time.time() * 1000)
        data["_fotmobSyncedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        with DATA_PATH.open("w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        print(f"[OK] Saved {DATA_PATH}")
    else:
        print("[INFO] No updates written.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
