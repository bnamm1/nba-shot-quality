"""Load the Spanish Liga ACB 2025-26 data, and the NBA shots used for comparison.

Run fetch_data.py first.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import numpy as np
import pandas as pd

REPO = Path(__file__).resolve().parent
SKILLCORNER = REPO / "data/skillcorner"
STANDINGS = REPO / "data/standings"
RESULTS = REPO / "results"
NBA_REPO = REPO.parent

HOOP_X = -40.76  # feet; FIBA hoops are 1.575 m in from the baseline of a 28 m court

# Both leagues' shot labels reduced to one shared list.
ACB_FAMILY = {
    "catchAndShoot": "jumper", "offMove": "jumper", "leaner": "jumper",
    "heave": "jumper", "dribblePullUp": "pullup", "shakeAndRaise": "pullup",
    "stepback": "stepback", "postFadeaway": "fadeaway", "hook": "hook",
    "floater": "floater", "layup": "layup", "dunk": "dunk", "lob": "lob", "tip": "tip",
}
NBA_FAMILY = [  # first match wins
    ("alley oop", "lob"), ("tip|putback", "tip"), ("dunk", "dunk"), ("hook", "hook"),
    ("floating", "floater"), ("layup", "layup"), ("step back", "stepback"),
    ("pullup|pull-up", "pullup"), ("fadeaway|turnaround", "fadeaway"),
]
FAMILIES = sorted(set(ACB_FAMILY.values()))

# Wikipedia team code -> SkillCorner team id
TEAM_IDS = {
    "GIR": 1315, "BUR": 1316, "COV": 1319, "BRE": 1322, "HIO": 1323, "VBC": 1325,
    "BKN": 1326, "DGC": 1328, "BAX": 1330, "CAZ": 1331, "MBA": 1332, "LLT": 1333,
    "UCM": 1334, "SBB": 1335, "JOV": 1336, "RMB": 1338, "UNI": 1339, "BAR": 1340,
}


def drop_heaves(df: pd.DataFrame) -> pd.DataFrame:
    """Drop end-of-period heaves, using the NBA project's 2025-26 rule."""
    return df[~(df["distance"].ge(36) & df["seconds_left"].le(3))].reset_index(drop=True)


def load_acb_shots() -> pd.DataFrame:
    """Field goal attempts in the 10 published games, one row per shot.

    Missed shots on which the shooter was fouled are left out: box scores, and
    the NBA data, do not count them as attempts.
    """
    frames = []
    for path in sorted(SKILLCORNER.glob("matches/*/*_dynamic_events.json")):
        frames.append(pd.DataFrame(json.loads(path.read_text())["shots"]))
    d = pd.concat(frames, ignore_index=True)
    d = d[~(d["fouled"].astype(bool) & ~d["outcome"].astype(bool))]
    d = d[d["location"].notna()].copy()

    xy = np.array(d["location"].tolist(), dtype=float)
    d["depth"] = xy[:, 0] - HOOP_X          # feet out from the hoop, toward half court
    d["side"] = np.abs(xy[:, 1])            # feet to either side of the hoop
    d["made"] = d["outcome"].astype(int)
    d["value"] = np.where(d["three"].astype(bool), 3, 2)
    d["family"] = d["complexShotType"].map(ACB_FAMILY)
    assert d["family"].notna().all(), "unmapped ACB shot type"
    d["seconds_left"] = d["startGameClock"]
    d["shot_clock"] = d["shotClock"]
    d["distance"] = np.hypot(d["depth"], d["side"])
    return drop_heaves(d)


def load_nba_shots(year: int) -> pd.DataFrame:
    cols = ["gameId", "personId", "playerName", "period", "clock", "xLegacy", "yLegacy",
            "shotValue", "shotResult", "subType", "SHOT_CLOCK_APPROX"]
    d = pd.read_csv(NBA_REPO / f"enriched_data/nbastatsv3_{year}_enriched_shots.csv",
                    usecols=cols, low_memory=False)
    d = d[d["shotValue"].isin([2, 3]) & d["xLegacy"].notna()].copy()
    d["depth"] = d["yLegacy"] / 10
    d["side"] = d["xLegacy"].abs() / 10
    d["distance"] = np.hypot(d["depth"], d["side"])
    d["made"] = d["shotResult"].str.lower().eq("made").astype(int)
    d["value"] = d["shotValue"].astype(int)
    label = d["subType"].fillna("").str.lower()
    d["family"] = np.select([label.str.contains(p) for p, _ in NBA_FAMILY],
                            [f for _, f in NBA_FAMILY], default="jumper")
    clock = d["clock"].str.extract(r"PT(\d+)M([\d.]+)S").astype(float)
    d["seconds_left"] = clock[0] * 60 + clock[1]
    d["shot_clock"] = d["SHOT_CLOCK_APPROX"]
    return drop_heaves(d)


def load_season_rows() -> pd.DataFrame:
    """Season shooting totals, one row per player per team.

    Drops the extra "total" row for traded players and joins the players listed
    under two ids.
    """
    a = pd.read_csv(SKILLCORNER / "aggregates/acb_shotsaggregates_20252026.csv")
    a = a[a["team_name"] != "total"].copy()
    alias = pd.read_csv(SKILLCORNER / "player_id_aliases.csv").set_index("player_id")
    a["player_name"] = (a["player_id"].map(alias["canonical_player_name"])
                        .fillna(a["player_name"]))
    a["player_id"] = (a["player_id"].map(alias["canonical_player_id"])
                      .fillna(a["player_id"]).astype(int))
    a["team_id"] = a["team_id"].astype(int)
    assert a["attempts"].sum() == 38029, "season total differs from SkillCorner's docs"
    return a


def load_standings() -> pd.DataFrame:
    """Regular-season table, rebuilt from all 306 scores and checked against the
    published table."""
    page = (STANDINGS / "wikipedia_season_page.wikitext").read_text()
    games = [(h, a, int(hs), int(as_)) for h, a, hs, as_ in re.findall(
        r"match_([A-Z]{3})_([A-Z]{3})=[^\n]*?(\d{2,3})–(\d{2,3})", page)
        if h in TEAM_IDS and a in TEAM_IDS]
    g = pd.DataFrame(games, columns=["home", "away", "hs", "as"])
    assert len(g) == 306 and not g.duplicated(["home", "away"]).any()
    sides = pd.concat([
        g.rename(columns={"home": "code", "hs": "pf", "as": "pa"})[["code", "pf", "pa"]],
        g.rename(columns={"away": "code", "as": "pf", "hs": "pa"})[["code", "pf", "pa"]]])
    t = (sides.assign(wins=sides["pf"] > sides["pa"], games=1)
         .groupby("code")[["games", "wins", "pf", "pa"]].sum())

    table = (STANDINGS / "wikipedia_table.wikitext").read_text()
    table = table.split("<!-- Team definitions")[0]  # skip the tie-breaker tables below
    published = re.findall(r"^\| win_([A-Z]{3})=(\d+)\s*\| loss_\1=\d+\s*"
                           r"\| gf_\1=(\d+)\s*\| ga_\1=(\d+)", table, flags=re.M)
    assert len(published) == 18 and len({row[0] for row in published}) == 18
    # The grid has one score 10 points off (Andorra v Breogan); the table wins.
    for code, w, pf, pa in published:
        got = tuple(int(v) for v in t.loc[code, ["wins", "pf", "pa"]])
        if got != (int(w), int(pf), int(pa)):
            print(f"note: {code} rebuilt {got} vs table {(int(w), int(pf), int(pa))}")
            t.loc[code, ["wins", "pf", "pa"]] = int(w), int(pf), int(pa)
    t.index = t.index.map(TEAM_IDS).rename("team_id")
    return t
