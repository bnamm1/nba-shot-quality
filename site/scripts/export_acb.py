#!/usr/bin/env python3
"""
Turn the Spanish league results in acb/results/ into site/public/data/acb.json.

Kept apart from export_data.py because the NBA and ACB numbers come from different
data and can't share its tables. The export stops if the site's text about these
results would no longer be true.

Usage (from the repo root):
    python site/scripts/export_acb.py
"""

from __future__ import annotations

import json

import pandas as pd

from export_data import OUT, REPO, check

RESULTS = REPO / "acb" / "results"
# Short names without sponsors. Korean names are in src/i18n/ko.tsx.
TEAMS = {
    1315: ("GIR", "Girona"), 1316: ("BUR", "Burgos"), 1319: ("COV", "Granada"),
    1322: ("BRE", "Breogán"), 1323: ("HIO", "Lleida"), 1325: ("VBC", "Valencia"),
    1326: ("BKN", "Baskonia"), 1328: ("DGC", "Gran Canaria"), 1330: ("BAX", "Manresa"),
    1331: ("CAZ", "Zaragoza"), 1332: ("MBA", "Andorra"), 1333: ("LLT", "Tenerife"),
    1334: ("UCM", "Murcia"), 1335: ("SBB", "Bilbao"), 1336: ("JOV", "Joventut"),
    1338: ("RMB", "Real Madrid"), 1339: ("UNI", "Málaga"), 1340: ("BAR", "Barcelona"),
}


def main() -> None:
    model = json.loads((RESULTS / "shot_model.json").read_text())
    players = json.loads((RESULTS / "player_spoe.json").read_text())
    winning = json.loads((RESULTS / "team_winning.json").read_text())
    main_model = (pd.read_csv(RESULTS / "model_comparison.csv").set_index("model")
                  .loc["NBA model: location + shot type"])
    nba = model["nba_held_out"]

    check(model["n_games"] == 10, "the site says there are 10 games with individual shots")
    check(0.02 < nba["auc"] - main_model["auc"] < 0.05 and main_model["auc_lo"] > 0.55,
          "the NBA model no longer does a little worse on Spanish shots")
    check(abs(main_model["mean_predicted"] - main_model["mean_actual"]) < 0.01,
          "predicted and actual makes are no longer close in Spain")

    luck = {"acb": players["acb"], "nbaMatched": players["nba_2025_at_acb_shot_counts"],
            "nbaAll": players["nba_same_method"]["2025"]}
    (a_lo, a_hi), (n_lo, n_hi) = (luck[k]["skill_share_ci"] for k in ("acb", "nbaMatched"))
    check(max(a_lo, n_lo) < min(a_hi, n_hi),
          "skill shares in Spain and the NBA no longer overlap at similar shot counts")

    gen, mak = winning["wins_vs"]["generation"], winning["wins_vs"]["making"]
    check(gen["ci"][0] < 0 < gen["ci"][1] and mak["ci"][0] > 0,
          "shot-making is no longer the only part clearly linked to wins")

    t = pd.read_csv(RESULTS / "teams.csv")
    check(set(t["team_id"]) == set(TEAMS) and t["wins"].sum() == 306, "team data is incomplete")
    average = (t["generation"] * t["shots"]).sum() / t["shots"].sum()
    check((t["generation"] - average).abs().max() < 0.03 < t["making"].abs().max(),
          "teams no longer differ much less in shots created than in shots made")

    site = {
        "season": 2025, "games": model["n_games"],
        "model": {
            "nba": {"shots": nba["shots"], "auc": nba["auc"],
                    "predicted": nba["mean_predicted"], "actual": nba["mean_actual"]},
            "acb": {"shots": model["n_acb"], "auc": main_model["auc"],
                    "predicted": main_model["mean_predicted"], "actual": main_model["mean_actual"]},
            "acbRange": [main_model["auc_lo"], main_model["auc_hi"]],
        },
        "luck": {k: {"players": v["players"], "medianShots": v["median_shots"],
                     "share": v["skill_share"], "lo": v["skill_share_ci"][0],
                     "hi": v["skill_share_ci"][1]} for k, v in luck.items()},
        # Points per 100 shots, compared with the league average.
        "teams": [{"code": TEAMS[x.team_id][0], "name": TEAMS[x.team_id][1], "wins": int(x.wins),
                   "created": round(100 * (x.generation - average), 1),
                   "made": round(100 * x.making, 1)} for x in t.itertuples()],
        "link": {"created": gen, "made": mak},
    }
    (OUT / "acb.json").write_text(json.dumps(site, ensure_ascii=False, separators=(",", ":")))
    print("acb.json: all checks passed")


if __name__ == "__main__":
    main()
