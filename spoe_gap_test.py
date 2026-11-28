#!/usr/bin/env python3
"""
Why do the paper's 2024-25 SPOE and the 12-season table disagree?

The two differ in three ways at once. This changes them one at a time and
reports how far the average player's SPOE moves at each step:

  paper model      70 inputs, trained on 80% of 2024-25, scores every shot
    -> unseen      70 inputs, 5-fold out-of-fold within 2024-25   (overlap)
    -> inputs      33 inputs, 5-fold out-of-fold within 2024-25   (inputs)
    -> seasons     33 inputs, trained on the other 11 seasons     (seasons)

The steps are sequential, so each number depends on the order. The "inputs" step
also includes tiny rounding differences in the LightGBM settings.

Reads the paper's notebook and results; writes only same_season_spoe/gap_test.json.

Usage:
    python spoe_gap_test.py
"""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

import spoe_analysis as base
from model_b import five_folds, lightgbm_params, load_season, make_model, out_of_fold

REPO = Path(__file__).resolve().parent
OUT = REPO / "same_season_spoe" / "gap_test.json"
MIN_SHOTS = 100


def main() -> None:
    ns = load_season()
    df, X, y = ns["df"], ns["X"], ns["y"]
    params = lightgbm_params()
    folds = five_folds(X, y)

    paper = make_model(ns["preprocess_dense"], params).fit(ns["X_train"], ns["y_train"])
    p = {"paper": paper.predict_proba(X)[:, 1],
         "unseen": out_of_fold(X, y, ns["preprocess_dense"], params, folds)}
    print("70-input models done", flush=True)

    ctx = base.engineer(pd.read_csv(
        REPO / "enriched_data/nbastatsv3_2024_enriched_shots.csv", low_memory=False))
    assert (ctx["personId"].to_numpy() == df["personId"].to_numpy()).all()
    nums, cats = base.NUMERIC + base.BINARY, base.CATEGORICAL
    pre33 = ColumnTransformer([
        ("num", SimpleImputer(strategy="median"), nums),
        ("cat", Pipeline([("imp", SimpleImputer(strategy="most_frequent")),
                          ("ohe", OneHotEncoder(handle_unknown="ignore",
                                                sparse_output=False))]), cats)])
    p["inputs"] = out_of_fold(ctx[nums + cats], y, pre33, base.LGBM_PARAMS, folds)
    print("33-input models done", flush=True)

    value = df["shotValue"].astype(float).to_numpy()
    shots = pd.DataFrame({"personId": df["personId"].to_numpy(), "n": 1})
    for step, prob in p.items():
        shots[step] = y.to_numpy() * value - prob * value
    players = shots.groupby("personId").sum()

    # Published 12-season table, re-joined by personId. Players who lost shots to
    # a name-spelling split are excluded: their totals are not comparable.
    pub = pd.read_csv(REPO / "spoe_analysis/player_season_spoe.csv")
    pub = (pub[pub["season_year"] == 2024].groupby("personId")
           .agg(n_pub=("n_shots", "sum"), seasons=("spoe", "sum")))
    players = players.join(pub, how="inner")
    players = players[(players["n"] >= MIN_SHOTS) & (players["n"] == players["n_pub"])]

    def moved(a: str, b: str) -> float:
        return float((players[a] - players[b]).abs().mean())

    result = {
        "season": "2024-25", "n_players": len(players),
        "steps": [
            {"key": "overlap", "mean_abs_change": moved("paper", "unseen")},
            {"key": "inputs", "mean_abs_change": moved("unseen", "inputs")},
            {"key": "seasons", "mean_abs_change": moved("inputs", "seasons")},
        ],
        "total_mean_abs_change": moved("paper", "seasons"),
    }
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
