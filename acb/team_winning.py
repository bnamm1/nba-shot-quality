#!/usr/bin/env python3
"""
Question 3: do good shots or good shooters win games?

The NBA project compares expected points scored AND allowed. This data has no
defensive side, so only the offensive half can be repeated for the season:
shot generation (expected points per shot) and shot-making (points above that).
The expected-wins formula itself is checked on real points.
"""

from __future__ import annotations

import json

import numpy as np
import pandas as pd
from scipy.optimize import minimize_scalar

from acb_data import RESULTS, load_season_rows, load_standings
from player_spoe import ZONES

SEED = 42


def corr_ci(x: pd.Series, y: pd.Series) -> dict:
    rng = np.random.default_rng(SEED)
    x, y = x.to_numpy(float), y.to_numpy(float)
    boots = []
    for _ in range(5000):
        i = rng.integers(0, len(x), len(x))
        boots.append(np.corrcoef(x[i], y[i])[0, 1])
    return {"r": float(np.corrcoef(x, y)[0, 1]),
            "ci": [float(v) for v in np.nanpercentile(boots, [2.5, 97.5])]}


def main() -> None:
    rows, value = load_season_rows(), pd.Series(ZONES)
    g = rows.groupby("team_id")
    att = pd.DataFrame({z: g[f"zone_{z}_attempts"].sum() for z in ZONES})
    made = pd.DataFrame({z: g[f"zone_{z}_mades"].sum() for z in ZONES})
    p = made.sum() / att.sum()
    shots = att.sum(axis=1)
    t = pd.DataFrame({
        "team": g["team_name"].first(), "shots": shots,
        "generation": (att * p * value).sum(axis=1) / shots,
        "making": (made * value).sum(axis=1) / shots - (att * p * value).sum(axis=1) / shots,
    }).join(load_standings(), how="inner")
    assert len(t) == 18 and t["games"].eq(34).all() and t["wins"].sum() == 306
    t["points_per_game"], t["allowed_per_game"] = t["pf"] / 34, t["pa"] / 34

    def expected(k: float) -> pd.Series:
        return 34 / (1 + (t["pa"] / t["pf"]) ** k)

    best = minimize_scalar(lambda k: ((expected(k) - t["wins"]) ** 2).mean(),
                           bounds=(2, 30), method="bounded").x
    t["expected_wins_real_points"] = expected(14)
    t["wins_above_expected"] = t["wins"] - t["expected_wins_real_points"]
    t.sort_values("wins", ascending=False).round(3).to_csv(RESULTS / "teams.csv")

    e = pd.read_csv(RESULTS / "game_expected_points.csv")
    both = e.merge(e, on="gameId", suffixes=("", "_opp"))
    both = both[both["offTeamId"] < both["offTeamId_opp"]]
    fg_gap, x_gap = both["actual"] - both["actual_opp"], both["expected"] - both["expected_opp"]

    out = {
        "wins_vs": {c: corr_ci(t[c], t["wins"]) for c in
                    ("generation", "making", "points_per_game", "allowed_per_game")},
        "spread_between_teams": {c: float(t[c].std()) for c in ("generation", "making")},
        "expected_wins_from_real_points": {
            str(k): {"mae": float((expected(k) - t["wins"]).abs().mean()),
                     "r": float(expected(k).corr(t["wins"]))} for k in (14, round(best, 1))},
        "best_exponent": float(best),
        "ten_games": {"games": len(both),
                      "more_expected_points_also_scored_more_from_the_field":
                          int((np.sign(fg_gap) == np.sign(x_gap)).sum())},
    }
    (RESULTS / "team_winning.json").write_text(json.dumps(out, indent=2) + "\n")
    print(t.sort_values("wins", ascending=False).round(3).to_string()); print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
