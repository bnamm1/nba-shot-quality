#!/usr/bin/env python3
"""
Question 2: is beating expectations skill or luck?

ACB has season totals per player, not every shot, so "expected" here is the
league's FG% in five zones. That is simpler than the NBA project's model. To keep
the comparison fair, the same five-zone method is also run on NBA shots.

A player's own shots are left out of the league average they are compared with.
"""

from __future__ import annotations

import json

import numpy as np
import pandas as pd

from acb_data import RESULTS, load_nba_shots, load_season_rows

ZONES = {"restricted_area": 2, "paint_non_ra": 2, "mid_range": 2,
         "corner_3": 3, "above_break_3": 3}
CONTEST = {"contested_two": 2, "contested_three": 3,
           "uncontested_two": 2, "uncontested_three": 3}
TYPES = ["catch_and_shoot", "dribble_pull_up", "dunk", "floater", "hook", "layup", "leaner",
         "lob", "off_move", "post_fadeaway", "shake_and_raise", "stepback", "tip"]
MIN_SHOTS = 100
NBA_YEARS = (2024, 2025)
SEED = 42


def spoe(att: pd.DataFrame, made: pd.DataFrame, value: pd.Series) -> pd.DataFrame:
    """Points above expected per player. Columns of att/made are shot groups."""
    p = (made.sum() - made) / (att.sum() - att)  # league FG% without this player
    out = pd.DataFrame({"shots": att.sum(axis=1), "actual": (made * value).sum(axis=1),
                        "expected": (att * p * value).sum(axis=1),
                        "se": np.sqrt((att * p * (1 - p) * value ** 2).sum(axis=1))})
    out = out[out["shots"] >= MIN_SHOTS].copy()
    out["spoe"] = out["actual"] - out["expected"]
    out["spoe_per_100"] = 100 * out["spoe"] / out["shots"]
    out["se_per_100"] = 100 * out["se"] / out["shots"]
    z = out["spoe"] / out["se"]
    out["result"] = np.select([z > 1.96, z < -1.96], ["above", "below"], "not distinguishable")
    return out


def split_luck(s: pd.DataFrame) -> dict:
    """The NBA project's method: take shooting luck out of the spread in SPOE."""
    def share(d):
        total, luck = d["spoe_per_100"].var(ddof=1), (d["se_per_100"] ** 2).mean()
        skill = max(0.0, total - luck)
        return skill / max(total, luck), np.sqrt(skill)

    rng = np.random.default_rng(SEED)
    boots = np.array([share(s.iloc[rng.integers(0, len(s), len(s))]) for _ in range(2000)])
    rel, spread = share(s)
    counts = s["result"].value_counts()
    return {"players": len(s), "median_shots": float(s["shots"].median()),
            "skill_share": float(rel), "skill_share_ci": np.percentile(boots[:, 0], [2.5, 97.5]).tolist(),
            "skill_spread_per_100": float(spread),
            "skill_spread_ci": np.percentile(boots[:, 1], [2.5, 97.5]).tolist(),
            **{k: int(counts.get(k, 0)) for k in ("above", "below", "not distinguishable")}}


def shrink(s: pd.DataFrame) -> pd.Series:
    """Best guess at true SPOE per 100: pull each player toward the average."""
    tau2 = split_luck(s)["skill_spread_per_100"] ** 2
    mean = np.average(s["spoe_per_100"], weights=s["shots"])
    keep = tau2 / (tau2 + s["se_per_100"] ** 2)
    return mean + keep * (s["spoe_per_100"] - mean)


def nba_zones(year: int) -> pd.DataFrame:
    d = load_nba_shots(year)
    corner = d["side"].ge(22) & d["depth"].le(5)
    paint = d["side"].le(8) & d["depth"].le(13.75)  # key ends 19 ft from the baseline
    d["zone"] = np.select(
        [d["value"].eq(3) & corner, d["value"].eq(3), d["distance"].le(4), paint],
        ["corner_3", "above_break_3", "restricted_area", "paint_non_ra"], "mid_range")
    return d


def nba_spoe(d: pd.DataFrame) -> pd.DataFrame:
    g = d.groupby(["personId", "zone"])["made"].agg(["size", "sum"])
    att, made = (g[c].unstack(fill_value=0)[list(ZONES)] for c in ("size", "sum"))
    return spoe(att, made, pd.Series(ZONES))


def main() -> None:
    rows = load_season_rows()
    names = rows.groupby("player_id")["player_name"].first()
    teams = (rows.sort_values("attempts", ascending=False)
             .groupby("player_id")["team_name"].agg(lambda s: " / ".join(s.unique())))

    def acb(groups: dict, att_col: str, made_col: str) -> pd.DataFrame:
        g = rows.groupby("player_id")
        att = pd.DataFrame({k: g[att_col.format(k)].sum() for k in groups})
        made = pd.DataFrame({k: g[made_col.format(k)].sum() for k in groups})
        return spoe(att, made, pd.Series(groups))

    main_ = acb(ZONES, "zone_{}_attempts", "zone_{}_mades")
    by_contest = acb(CONTEST, "{}_attempts", "{}_mades")
    # Shot types do not say whether a shot was a two or a three, so this check is
    # on makes above expected, not points.
    by_type = acb({t: 1 for t in TYPES}, "cst_{}_attempts", "cst_{}_mades")

    main_["spoe_per_100_shrunk"] = shrink(main_)
    # Same verdict whichever way "expected" is worked out.
    main_["same_result_all_methods"] = [
        r != "not distinguishable"
        and all(i in o.index and o.at[i, "result"] == r for o in (by_contest, by_type))
        for i, r in main_["result"].items()]
    table = main_.join(names).join(teams).sort_values("spoe", ascending=False)
    first = ["player_name", "team_name", "shots"]
    table[first + [c for c in table if c not in first]].round(2).to_csv(
        RESULTS / "player_spoe.csv", index_label="player_id")

    nba_shots = {y: nba_zones(y) for y in NBA_YEARS}
    nba = {y: nba_spoe(s) for y, s in nba_shots.items()}
    both = nba[NBA_YEARS[0]].join(nba[NBA_YEARS[1]], how="inner", rsuffix="_next")
    both = both[(both["shots"] >= 200) & (both["shots_next"] >= 200)]

    def same(other):
        j = main_.join(other, how="inner", rsuffix="_o")
        return float(j["spoe_per_100"].corr(j["spoe_per_100_o"]))

    # NBA players cut to ACB-sized samples, so shot volume is not the difference.
    rng = np.random.default_rng(SEED)
    d = nba_shots[NBA_YEARS[1]]
    d = d.iloc[rng.permutation(len(d))]
    n_shots = d.groupby("personId")["made"].transform("size")
    d = d[n_shots >= MIN_SHOTS]
    ids = d["personId"].unique()
    cap = pd.Series(rng.choice(main_["shots"].to_numpy(), len(ids)), index=ids)
    small = nba_spoe(d[d.groupby("personId").cumcount() < d["personId"].map(cap)])

    located = sum(rows[f"zone_{z}_attempts"].sum() for z in ZONES)
    held = main_[main_["same_result_all_methods"]]["result"].value_counts()
    out = {"acb": split_luck(main_),
           "acb_same_result_all_methods": {k: int(held.get(k, 0)) for k in ("above", "below")},
           "nba_same_method": {str(y): split_luck(s) for y, s in nba.items()},
           "nba_2025_at_acb_shot_counts": split_luck(small),
           "nba_year_to_year": {"players": len(both), "min_shots": 200,
                                "r": float(both["spoe_per_100"].corr(both["spoe_per_100_next"]))},
           "agreement_with_other_baselines": {"contested x shot value": same(by_contest),
                                              "shot type (makes)": same(by_type)},
           "share_of_attempts_in_five_zones": float(located / rows["attempts"].sum())}
    (RESULTS / "player_spoe.json").write_text(json.dumps(out, indent=2) + "\n")
    print(json.dumps(out, indent=1))
    show = ["player_name", "team_name", "shots", "spoe", "spoe_per_100", "spoe_per_100_shrunk", "result",
            "same_result_all_methods"]
    print(table[show].head(12).round(1).to_string()); print(table[show].tail(8).round(1).to_string())


if __name__ == "__main__":
    main()
