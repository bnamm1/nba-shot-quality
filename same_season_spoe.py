#!/usr/bin/env python3
"""
Same-season SPOE: each season is its own "league average".

This is an UPDATED ANALYSIS. It does not replace spoe_analysis.py or any file
behind the submitted paper, and it writes only to same_season_spoe/.

WHY
---
spoe_analysis.py scores each season with a model trained on the other eleven.
That keeps a shot out of its own expectation, but it also makes "average" mean
"average across other years". The NBA's shot labels changed a lot over those
years (e.g. "Pullup Jump shot": 3.2% of shots at 58.6% FG in 2013-14, 11.6% at
37.6% in 2024-25), so older seasons misprice today's shots.

WHAT CHANGES
------------
1. Same-season baseline. Within each season, 5-fold out-of-fold scoring: every
   shot is scored by a model trained on the other 80% of THAT season. Same 33
   shot-context inputs and LightGBM settings as spoe_analysis.py.
2. Players are grouped by personId only. Spelling variants (Poeltl / Pöltl,
   Butler / Butler III) no longer split a player or drop shots.

WHAT IT DOES NOT FIX
--------------------
In the early seasons the labels themselves look outcome-dependent (makes were
tagged "pull-up" more often than misses). Same-season training cannot undo that,
so results are also reported for 2017-18 onward, and earlier seasons are flagged.

Usage:
    python same_season_spoe.py
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import StratifiedKFold

import spoe_analysis as base
from seasons import ALL_SEASONS, PAPER_SEASON, TEAM_HEAVES_FROM, drop_team_heaves

REPO = Path(__file__).resolve().parent
OUT_DIR = REPO / "same_season_spoe"
MIN_SHOTS = 100
N_FOLDS = 5
TIERS = (100, 200, 400, 600, 800)
CAUTION_BEFORE = 2017  # 2013-14 .. 2016-17: label coding looks outcome-dependent


def score_season(d: pd.DataFrame) -> np.ndarray:
    """5-fold out-of-fold p(make) using only this season's shots."""
    X = d[base.NUMERIC + base.BINARY].astype("float32")
    X = X.fillna(X.median())
    dummies = [pd.get_dummies(d[c].fillna("NA"), prefix=c).astype("float32")
               for c in base.CATEGORICAL]
    X = pd.concat([X, *dummies], axis=1)
    X.columns = [f"f{i}" for i in range(X.shape[1])]
    y = d["made"].to_numpy()

    p = np.full(len(d), np.nan)
    folds = StratifiedKFold(N_FOLDS, shuffle=True, random_state=base.RANDOM_STATE)
    for tr, te in folds.split(X, y):
        model = LGBMClassifier(**base.LGBM_PARAMS).fit(X.iloc[tr], y[tr])
        p[te] = model.predict_proba(X.iloc[te])[:, 1]
    return p


def tier_table(ps: pd.DataFrame) -> list[dict]:
    yoy = base.year_over_year(ps)
    rows = []
    for lo in TIERS:
        s = yoy[(yoy["n_shots_x"] >= lo) & (yoy["n_shots_x1"] >= lo)]
        ci_lo, ci_hi = base.clustered_bootstrap_r(s)
        rows.append({
            "min_shots": lo, "n_pairs": len(s),
            "n_players": int(s["personId"].nunique()),
            "r": float(s["spoe_per_shot_x"].corr(s["spoe_per_shot_x1"])),
            "ci_lo": ci_lo, "ci_hi": ci_hi,
        })
    return rows


def summarize(ps: pd.DataFrame) -> dict:
    _, eb = base.empirical_bayes(ps)
    counts = ps["significant"].value_counts()
    return {
        "n_player_seasons": len(ps),
        "n_players": int(ps["personId"].nunique()),
        "above": int(counts.get("above", 0)),
        "below": int(counts.get("below", 0)),
        "not_distinguishable": int(counts.get("not distinguishable", 0)),
        "reliability": eb["reliability"],
        "tiers": tier_table(ps),
    }


def label_drift(df: pd.DataFrame) -> pd.DataFrame:
    """League share and FG% of shots labelled exactly 'Pullup Jump shot'."""
    rows = []
    for yr, d in df.groupby("season_year"):
        is_pullup = d["subType"].eq("Pullup Jump shot")
        rows.append({
            "season": base.season_label(yr),
            "share_pct": 100 * is_pullup.mean(),
            "fg_pct": 100 * d.loc[is_pullup, "made"].mean(),
        })
    return pd.DataFrame(rows)


def main() -> None:
    t0 = time.time()
    OUT_DIR.mkdir(exist_ok=True)
    base.READ_COLS = [*base.READ_COLS, "clock"]  # needed by the team-heave rule
    df = base.load_all(ALL_SEASONS)
    for yr in ALL_SEASONS:
        if yr >= TEAM_HEAVES_FROM:
            season = df["season_year"].eq(yr)
            kept = drop_team_heaves(df[season], yr)
            print(f"  {base.season_label(yr)}: left out {season.sum() - len(kept)} "
                  "shots affected by the team-heave rule")
            df = pd.concat([df[~season], kept], ignore_index=True)

    # One name per personId, so name spellings can never split a player.
    names = (pd.read_csv(REPO / "player_names.csv")
             .set_index("personId")["playerFullName"])
    missing = set(df["personId"]) - set(names.index)
    fallback = df.groupby("personId")["playerName"].last()
    df["playerName"] = df["personId"].map(names).fillna(df["personId"].map(fallback))
    print(f"players without a full name: {len(missing)}")

    df["p_make"] = np.nan
    auc = {}
    for yr, idx in df.groupby("season_year").groups.items():
        d = df.loc[idx]
        p = score_season(d)
        df.loc[idx, "p_make"] = p
        auc[base.season_label(yr)] = float(roc_auc_score(d["made"], p))
        print(f"  {base.season_label(yr)}: AUC {auc[base.season_label(yr)]:.4f} "
              f"({time.time() - t0:.0f}s)", flush=True)
    assert df["p_make"].notna().all(), "every shot must be scored"

    ps = base.player_seasons(df, MIN_SHOTS)
    assert not ps.duplicated(["season_year", "personId"]).any(), "split player found"
    ps["caution"] = ps["season_year"] < CAUTION_BEFORE
    ps.to_csv(OUT_DIR / "player_season_spoe.csv", index=False)

    label_drift(df).to_csv(OUT_DIR / "label_drift.csv", index=False)

    # "all" and "from_2017" stop at the paper's last season, so they can be compared
    # with the paper. "latest" adds every season since.
    in_paper = ps[ps["season_year"] <= PAPER_SEASON]
    summary = {
        "method": {
            "n_inputs": len(base.NUMERIC + base.BINARY + base.CATEGORICAL),
            "n_folds": N_FOLDS, "min_shots": MIN_SHOTS,
            "n_shots": int(df["season_year"].le(PAPER_SEASON).sum()),
            "caution_before": CAUTION_BEFORE,
        },
        "auc_by_season": auc,
        "all": summarize(in_paper),
        "from_2017": summarize(in_paper[~in_paper["caution"]]),
        "latest": {
            "n_shots": len(df), "n_seasons": len(ALL_SEASONS),
            "all": summarize(ps),
            "from_2017": summarize(ps[~ps["caution"]]),
        },
    }
    (OUT_DIR / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    for k, s in (("paper seasons", summary["all"]),
                 ("paper seasons, 2017+", summary["from_2017"]),
                 ("all seasons", summary["latest"]["all"]),
                 ("all seasons, 2017+", summary["latest"]["from_2017"])):
        print(f"{k}: n={s['n_player_seasons']} reliability={s['reliability']:.3f} "
              f"r>=200={s['tiers'][1]['r']:.3f}")
    print(f"done in {time.time() - t0:.0f}s -> {OUT_DIR}")


if __name__ == "__main__":
    main()
