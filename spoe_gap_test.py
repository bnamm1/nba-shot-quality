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

import ast
import contextlib
import io
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier
from sklearn.base import clone
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

import spoe_analysis as base

REPO = Path(__file__).resolve().parent
NOTEBOOK = REPO / "NBA_Shot_Quality_Modeling_XGB_CatBoost_NO_PRIOR.ipynb"
OUT = REPO / "same_season_spoe" / "gap_test.json"
SETUP_CELLS = (1, 3, 6, 10)  # imports, load, features, split + preprocessing
MIN_SHOTS = 100


def paper_setup() -> dict:
    """Run the paper notebook's own setup cells, so features match exactly."""
    cells = json.loads(NOTEBOOK.read_text())["cells"]
    ns: dict = {"display": lambda *a, **k: None}
    with contextlib.redirect_stdout(io.StringIO()):
        for i in SETUP_CELLS:
            exec("".join(cells[i]["source"]), ns)
    assert len(ns["num_features"]) == 63 and len(ns["cat_features"]) == 7
    return ns


def make_model(pre, params) -> Pipeline:
    return Pipeline([("pre", clone(pre)), ("clf", LGBMClassifier(**params))])


def out_of_fold(X, y, pre, params, folds) -> np.ndarray:
    p = np.full(len(X), np.nan)
    for tr, te in folds:
        model = make_model(pre, params).fit(X.iloc[tr], y.iloc[tr])
        p[te] = model.predict_proba(X.iloc[te])[:, 1]
    return p


def main() -> None:
    ns = paper_setup()
    df, X, y = ns["df"], ns["X"], ns["y"]
    tuned = pd.read_csv(REPO / "model_results_no_prior.csv").set_index("model")
    params = {**ast.literal_eval(tuned.loc["lightgbm", "best_params"]),
              "random_state": 42, "n_jobs": -1, "verbose": -1}
    folds = list(StratifiedKFold(5, shuffle=True, random_state=42).split(X, y))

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
