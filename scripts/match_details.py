"""استخراج إحصائيات المباراة وتشكيلتها من صفحة المصدر (دوال مشتركة للمزامنة الليلية)."""
import json
import re

POS_MAP = {
    "GK": "حارس مرمى",
    "G": "حارس مرمى",
    "CB": "مدافع",
    "LB": "ظهير أيسر",
    "RB": "ظهير أيمن",
    "LWB": "ظهير أيسر",
    "RWB": "ظهير أيمن",
    "DM": "وسط دفاعي",
    "CM": "وسط",
    "AM": "وسط هجومي",
    "LM": "وسط أيسر",
    "RM": "وسط أيمن",
    "LW": "جناح أيسر",
    "RW": "جناح أيمن",
    "ST": "مهاجم",
    "CF": "مهاجم",
    "F": "مهاجم",
    "M": "وسط",
    "D": "مدافع",
}

STAT_KEY_MAP = {
    "Ball possession": "الاستحواذ",
    "Expected goals (xG)": "الأهداف المتوقعة (xG)",
    "Total shots": "إجمالي التسديدات",
    "Shots on target": "التسديدات على المرمى",
    "Shots off target": "تسديدات خارج المرمى",
    "Blocked shots": "تسديدات متصدة",
    "Big chances": "فرص محققة",
    "Big chances missed": "فرص محققة ضائعة",
    "Passes": "التمريرات",
    "Accurate passes": "التمريرات الصحيحة",
    "Pass accuracy": "دقة التمريرات",
    "Touches in opposition box": "لمسات داخل منطقة الخصم",
    "Corners": "الركنيات",
    "Offsides": "التسلل",
    "Fouls committed": "الأخطاء",
    "Yellow cards": "بطاقات صفراء",
    "Red cards": "بطاقات حمراء",
    "Keeper saves": "تصديات الحارس",
    "Tackles": "الافتكاكات",
    "Interceptions": "الاعتراضات",
    "Clearances": "التشتيتات",
    "Accurate crosses": "عرضيات صحيحة",
    "Accurate long balls": "تمريرات طويلة صحيحة",
    "Aerial duels won": "صراعات هوائية ناجحة",
    "Blocks": "تصديات دفاعية (بلوك)",
    "Duels won": "صراعات ثنائية ناجحة",
    "Ground duels won": "صراعات أرضية ناجحة",
    "Hit woodwork": "تسديدات في القائم/العارضة",
    "Opposition half": "تمريرات في نصف ملعب الخصم",
    "Own half": "تمريرات في نصف الملعب",
    "Shots inside box": "تسديدات داخل المنطقة",
    "Shots outside box": "تسديدات خارج المنطقة",
    "Successful dribbles": "مراوغات ناجحة",
    "Throws": "رميات تماس",
}


def extract_next_data(html):
    m = re.search(
        r'<script[^>]*id=["\']__NEXT_DATA__["\'][^>]*>(.*?)</script>',
        html,
        flags=re.S | re.I,
    )
    if not m:
        return None
    return json.loads(m.group(1))


def format_stat_val(val):
    if val is None:
        return "0"
    return str(val).strip()


def extract_match_stats(content):
    """يستخرج إحصائيات المباراة من content.stats.Periods.All.stats"""
    stats_obj = content.get("stats") or {}
    periods = stats_obj.get("Periods") or {}
    all_period = periods.get("All") or {}
    groups = all_period.get("stats") or []

    # أحياناً تكون البيانات داخل content.stats.Ede أو فترات مختلفة
    if not groups and isinstance(stats_obj.get("stats"), list):
        groups = stats_obj.get("stats") or []

    out = []
    seen = set()
    for grp in groups:
        items = grp.get("stats") if isinstance(grp, dict) else None
        if not isinstance(items, list):
            continue
        for item in items:
            if not isinstance(item, dict) or item.get("type") == "title":
                continue
            vals = item.get("stats")
            if not isinstance(vals, list) or len(vals) < 2:
                continue
            raw_title = (item.get("title") or "").strip()
            if not raw_title:
                continue
            ar_title = STAT_KEY_MAP.get(raw_title, raw_title)
            if ar_title in seen:
                continue
            seen.add(ar_title)
            hv = format_stat_val(vals[0])
            av = format_stat_val(vals[1])
            if raw_title == "Ball possession" or item.get("format") == "percentage":
                if not hv.endswith("%"):
                    hv += "%"
                if not av.endswith("%"):
                    av += "%"
            out.append({"name": ar_title, "home": hv, "away": av})
    return out


def player_pos_label(pl, is_starter):
    if pl.get("role") == "Keeper" or pl.get("positionId") == 11:
        return "حارس مرمى"
    us = pl.get("usualPlayingPositionId")
    pos_str = str(pl.get("positionStringShort") or "").upper()
    if pos_str in POS_MAP:
        return POS_MAP[pos_str]
    if us == 0:
        return "حارس مرمى"
    return "أساسي" if is_starter else "بديل"


def player_rating(pl):
    perf = pl.get("performance") or {}
    r = perf.get("rating")
    if r is None:
        r = pl.get("rating")
    if r is None:
        return None
    try:
        return f"{float(r):.2f}"
    except (ValueError, TypeError):
        return str(r)


def sub_event_note(pl):
    perf = pl.get("performance") or {}
    events = perf.get("substitutionEvents") or []
    for ev in events:
        if ev.get("type") == "subIn" and ev.get("time") is not None:
            return f"دخل {ev.get('time')}'"
    return ""


def parse_team_lineup(team_obj, id_to_ar_name):
    if not isinstance(team_obj, dict):
        return [], [], "", ""
    formation = str(team_obj.get("formation") or "").strip()
    coach_obj = team_obj.get("coach") or {}
    coach_name = str(coach_obj.get("name") or "").strip() if isinstance(coach_obj, dict) else ""
    if coach_name == "Habib Ben Romdhane":
        coach_name = "الحبيب بن رمضان"

    def convert(pl_list, is_starter):
        rows = []
        for pl in pl_list or []:
            if not isinstance(pl, dict):
                continue
            pid = str(pl.get("id") or "")
            raw_name = str(pl.get("name") or "").strip()
            name = id_to_ar_name.get(pid) or raw_name
            if not name:
                continue
            num = pl.get("shirtNumber")
            pos = player_pos_label(pl, is_starter)
            if not is_starter:
                note = sub_event_note(pl)
                if note:
                    pos = note
            row = {
                "num": str(num) if num is not None and str(num) != "" else "-",
                "name": name,
                "pos": pos,
            }
            if pid:
                row["id"] = pid  # لصورته في صفحة التشكيلة
            rt = player_rating(pl)
            if rt:
                row["rating"] = rt
            rows.append(row)
        return rows

    starters = convert(team_obj.get("starters") or [], True)
    subs = convert(team_obj.get("subs") or [], False)
    return starters, subs, formation, coach_name


def extract_match_lineups(content, id_to_ar_name):
    lu = content.get("lineup") or {}
    if not isinstance(lu, dict):
        return None
    h_st, h_sb, h_fm, h_co = parse_team_lineup(lu.get("homeTeam") or {}, id_to_ar_name)
    a_st, a_sb, a_fm, a_co = parse_team_lineup(lu.get("awayTeam") or {}, id_to_ar_name)
    if not h_st and not a_st:
        return None
    res = {
        "homeFormation": h_fm,
        "awayFormation": a_fm,
        "homeCoach": h_co,
        "awayCoach": a_co,
        "home": h_st,
        "away": a_st,
        "homeSubs": h_sb,
        "awaySubs": a_sb,
    }
    return res


def extract_half_stats(content):
    """إحصائيات كل شوط على حدة: {"first": [...], "second": [...]}"""
    periods = (content.get("stats") or {}).get("Periods") or {}
    out = {}
    for src, dest in (("FirstHalf", "first"), ("SecondHalf", "second")):
        rows = extract_match_stats({"stats": {"Periods": {"All": periods.get(src) or {}}}})
        if rows:
            out[dest] = rows
    return out


def extract_match_events(content, id_to_ar_name):
    """الأهداف (مع الصانع) والبطاقات والتبديلات بالترتيب الزمني. None إذا لم ينشرها المصدر."""
    events = ((content.get("matchFacts") or {}).get("events") or {}).get("events")
    if not isinstance(events, list):
        return None

    def name(pid, raw):
        return id_to_ar_name.get(str(pid or "")) or str(raw or "").strip()

    out = []
    for ev in events:
        kind = ev.get("type")
        row = {
            "min": str(ev.get("time") or "") + (f"+{ev['overloadTime']}" if ev.get("overloadTime") else ""),
            "side": "home" if ev.get("isHome") else "away",
        }
        if kind == "Goal" and not ev.get("isPenaltyShootoutEvent"):
            row.update(type="goal", name=name(ev.get("playerId"), ev.get("nameStr")))
            if ev.get("assistInput"):
                row["assist"] = name(ev.get("assistPlayerId"), ev["assistInput"])
            if ev.get("ownGoal"):
                row["note"] = "own"
            elif ev.get("goalDescriptionKey") == "penalty":
                row["note"] = "pen"
        elif kind == "Card":
            card = str(ev.get("card") or "").lower()
            row.update(type="red" if "red" in card else "yellow", name=name(ev.get("playerId"), ev.get("nameStr")))
        elif kind == "Substitution" and len(ev.get("swap") or []) == 2:
            on, off = ev["swap"]
            row.update(type="sub", name=name(on.get("id"), on.get("name")), out=name(off.get("id"), off.get("name")))
        else:
            continue
        if row["name"]:
            out.append(row)
    return out


def extract_player_stats(content):
    """إحصائيات كل لاعب في المباراة: {"h22": {"gk": 1, "s": {"saves": 3, "accurate_passes": [19, 21]}}}
    المفتاح: الجهة (h/a) ثم رقم القميص، وهو نفسه في التشكيلة."""
    home_id = str(((content.get("lineup") or {}).get("homeTeam") or {}).get("id") or "")
    players = content.get("playerStats")
    if not home_id or not isinstance(players, dict):
        return {}
    out = {}
    for pl in players.values():
        num, stats = pl.get("shirtNumber"), {}
        for group in pl.get("stats") or []:
            for item in (group.get("stats") or {}).values():
                st, key = item.get("stat") or {}, str(item.get("key") or "").split(".")[-1]
                val = st.get("value")
                if not key or key in stats or isinstance(val, bool) or not isinstance(val, (int, float)):
                    continue
                stats[key] = [val, st["total"]] if st.get("total") is not None else val
        if num not in (None, "") and stats.get("minutes_played"):
            row = {"s": stats}
            if pl.get("isGoalkeeper"):
                row["gk"] = 1
            out[("h" if str(pl.get("teamId")) == home_id else "a") + str(num)] = row
    return dict(sorted(out.items()))
