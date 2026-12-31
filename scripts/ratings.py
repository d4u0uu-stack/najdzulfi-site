"""تقييم الطواحين لكل لاعب في المباراة: نصفه تقييم المصدر، ونصفه نحسبه من أرقامه بمعايير ثابتة معلنة هنا."""
import json
import re

BASE = 6.4
# كم يزيد أو ينقص التقييم مع كل مرة
WEIGHTS = {
    "goals": 1.0, "assists": 0.7, "big_chance_created_team_title": 0.25, "chances_created": 0.1, "ShotsOnTarget": 0.12,
    "dribbles_succeeded": 0.08, "passes_into_final_third": 0.02, "accurate_crosses": 0.05, "big_chance_missed_title": -0.25,
    "tackles": 0.08, "interceptions": 0.08, "shot_blocks": 0.08, "clearances": 0.03, "recoveries": 0.03, "duel_won": 0.03, "duel_lost": -0.04,
    "clearance_off_the_line": 0.4, "dispossessed": -0.05, "dribbled_past": -0.08, "fouls": -0.04,
    "errors_led_to_shot": -0.3, "errors_led_to_goal": -0.8, "owngoal": -1.0, "conceded_penalties": -0.5,
}
KEEPER = {"saves": 0.2, "goals_conceded": -0.4, "saved_penalties": 0.8, "keeper_high_claim": 0.05, "assists": 0.7,
          "errors_led_to_shot": -0.3, "errors_led_to_goal": -0.8, "owngoal": -1.0, "conceded_penalties": -0.5}


def by_criteria(player):
    s, one = player.get("s") or {}, lambda v: float((v[0] if isinstance(v, list) else v) or 0)
    if one(s.get("minutes_played")) < 10:
        return None
    score = BASE + sum(w * one(s.get(k)) for k, w in (KEEPER if player.get("gk") else WEIGHTS).items())
    if player.get("gk"):
        score += 0.6 if not one(s.get("goals_conceded")) else 0
    else:
        done, tried = (s.get("accurate_passes") or [0, 0])[:2] if isinstance(s.get("accurate_passes"), list) else (0, 0)
        if tried >= 10:  # دقة التمرير حول 78%، وتأثيرها أكبر كل ما كثرت تمريراته
            score += (done / tried - 0.78) * min(tried, 60) / 30
    return max(4.0, min(10.0, score))


def match_ratings(data, folder):
    """يكتب nz في سطر كل لاعب بالتشكيلة. من لم يقيّمه المصدر لا نقيّمه."""
    n, season = 0, {}
    for row in data.get("results") or []:
        us = "home" if row.get("home") == "الزلفي" else "away"
        path = folder / f"pm-{row.get('fotmobId')}.json"
        lineups = row.get("matchLineups") or {}
        stats = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        for side in ("home", "away"):
            for pl in (lineups.get(side) or []) + (lineups.get(side + "Subs") or []):
                pl.pop("nz", None)
                source = (stats.get(f"{side[0]}{pl.get('num')}") or {})
                official = (source.get("s") or {}).get("rating_title") or pl.get("rating")
                mine = by_criteria(source) if source else None
                if not re.fullmatch(r"\d+(\.\d+)?", str(official or "")) or not float(official):
                    continue
                if mine:
                    pl["nz"] = f"{(float(official) + mine) / 2:.1f}"
                    n += 1
                if side == us and "كأس" not in str(row.get("stadium")):
                    season.setdefault(str(pl.get("num")), []).append(float(pl.get("nz") or official))
    # معدل الموسم من نفس التقييم، حتى لا تختلف صفحة اللاعب عن التشكيلة. ومن بلا معدل في المصدر يبقى بلا معدل
    for p in data.get("players") or []:
        got = season.get(str(p.get("num")))
        if got and re.fullmatch(r"\d+(\.\d+)?", str(p.get("rating") or "")):
            p["rating"] = f"{sum(got) / len(got):.2f}"
    print(f"[OK] تقييم الطواحين: {n} لاعب")
