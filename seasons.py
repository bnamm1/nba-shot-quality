"""
Season settings for everything added after the paper.

Seasons are named by their starting year (2025 = 2025-26). To add one, change
LATEST_SEASON and follow "Add a season" in site/README.md. The PAPER_ values
describe published results and must not change.
"""

from __future__ import annotations

import pandas as pd

PAPER_SEASON = 2024              # the paper's player, team and model results
PAPER_SEASONS = range(2013, 2025)  # the paper's 12-season analysis

LATEST_SEASON = 2025
ALL_SEASONS = range(PAPER_SEASONS.start, LATEST_SEASON + 1)

# From 2025-26, missed end-of-period heaves are charged to the team. The data
# stores them as separate "Heave" rows with no player, team or location, while
# made ones stay with the player. Keeping only the makes would make heaves look
# easy, so shots in this range are dropped whether or not they went in. Heave rows
# also appear in Q4 and overtime, so every period is covered.
TEAM_HEAVES_FROM = 2025
HEAVE_MIN_FEET = 36
HEAVE_MAX_SECONDS = 3.0


def season_label(year: int) -> str:
    return f"{year}-{str(year + 1)[-2:]}"


def seconds_left(clock: pd.Series) -> pd.Series:
    """Seconds left in the period, from values like PT00M02.40S."""
    parts = clock.astype(str).str.extract(r"PT(\d+)M([\d.]+)S").astype(float)
    return parts[0] * 60 + parts[1]


def drop_team_heaves(df: pd.DataFrame, year: int) -> pd.DataFrame:
    """Drop shots affected by the team-heave rule. No change before 2025-26."""
    if year < TEAM_HEAVES_FROM:
        return df
    left = seconds_left(df["clock"])
    if left.isna().any():
        raise ValueError(f"{int(left.isna().sum())} shots have an unreadable clock")
    feet = pd.to_numeric(df["shotDistance"], errors="coerce")
    affected = feet.ge(HEAVE_MIN_FEET) & left.le(HEAVE_MAX_SECONDS)
    return df[~affected].reset_index(drop=True)
