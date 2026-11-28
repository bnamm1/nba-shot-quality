#!/usr/bin/env python3
"""
Build player_names.csv: one full name for every shooter in ALL_SEASONS.

Starts with the paper's list (nba_players_2013_2025.csv, never changed) and adds
new players from the same NBA.com shot data used to check the shot clock. That
data is saved in shot_clock_validation/cache/, so later runs don't download it
again. Existing names keep their spelling. Stops without writing if any shooter
in a post-paper season is still missing a name.

Usage:
    python update_player_names.py
"""

from __future__ import annotations

from pathlib import Path

import pandas as pd

from seasons import ALL_SEASONS, PAPER_SEASONS, season_label
from validate_shot_clock import load_truth

REPO = Path(__file__).resolve().parent
PAPER_NAMES = REPO / "nba_players_2013_2025.csv"
OUT = REPO / "player_names.csv"


def main() -> None:
    names = pd.read_csv(PAPER_NAMES)
    for year in (y for y in ALL_SEASONS if y not in PAPER_SEASONS):
        found = (load_truth(season_label(year), verbose=False)
                 [["PLAYER_ID", "PLAYER_NAME"]].drop_duplicates()
                 .set_axis(["personId", "playerFullName"], axis=1))
        new = found[~found["personId"].isin(names["personId"])]
        names = pd.concat([names, new], ignore_index=True)

        shots = pd.read_csv(REPO / f"enriched_data/nbastatsv3_{year}_enriched_shots.csv",
                            usecols=["personId", "playerName"])
        missing = shots[~shots["personId"].isin(names["personId"])].drop_duplicates("personId")
        print(f"{season_label(year)}: {len(found)} shooters found, {len(new)} new, "
              f"{len(missing)} still missing")
        if len(missing):
            raise SystemExit(missing.to_string(index=False))

    assert names["personId"].is_unique and names["playerFullName"].notna().all()
    names.to_csv(OUT, index=False)
    print(f"{len(names)} names -> {OUT.name}")


if __name__ == "__main__":
    main()
