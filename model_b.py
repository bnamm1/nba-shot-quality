"""
The paper's main model (Model B), for use outside its notebook.

Features come from running the notebook's own setup cells, so they can't drift
from the paper. Only the season being loaded changes. Nothing is written.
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
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import Pipeline

from seasons import PAPER_SEASON, drop_team_heaves

REPO = Path(__file__).resolve().parent
NOTEBOOK = REPO / "NBA_Shot_Quality_Modeling_XGB_CatBoost_NO_PRIOR.ipynb"

# Positions of the notebook's setup cells. Update these if its cells move.
IMPORTS, LOAD, FEATURES, SPLIT = 1, 3, 6, 10


def load_season(year: int = PAPER_SEASON) -> dict:
    """Run the setup cells for one season; returns the notebook's variables."""
    cells = json.loads(NOTEBOOK.read_text())["cells"]
    ns: dict = {"display": lambda *a, **k: None}

    def run(i: int) -> None:
        exec("".join(cells[i]["source"]), ns)

    # The notebook uses paths relative to the repo root.
    with contextlib.chdir(REPO), contextlib.redirect_stdout(io.StringIO()):
        run(IMPORTS)
        ns["DATA_PATH"] = str(REPO / f"enriched_data/nbastatsv3_{year}_enriched_shots.csv")
        run(LOAD)
        ns["df"] = drop_team_heaves(ns["df"], year)
        run(FEATURES)
        run(SPLIT)

    assert len(ns["num_features"]) == 63 and len(ns["cat_features"]) == 7, (
        "Model B should have 70 inputs; check the notebook's setup cells")
    assert ns["current_season_year"] == year, "the notebook loaded the wrong season"
    return ns


def lightgbm_params() -> dict:
    """The tuned LightGBM settings saved with the paper's results."""
    saved = pd.read_csv(REPO / "model_results_no_prior.csv").set_index("model")
    return {**ast.literal_eval(saved.loc["lightgbm", "best_params"]),
            "random_state": 42, "n_jobs": -1, "verbose": -1}


def make_model(pre, params: dict) -> Pipeline:
    return Pipeline([("pre", clone(pre)), ("clf", LGBMClassifier(**params))])


def five_folds(X, y) -> list:
    return list(StratifiedKFold(5, shuffle=True, random_state=42).split(X, y))


def out_of_fold(X, y, pre, params: dict, folds) -> np.ndarray:
    """Score every shot with a model that hasn't seen it."""
    p = np.full(len(X), np.nan)
    for tr, te in folds:
        model = make_model(pre, params).fit(X.iloc[tr], y.iloc[tr])
        p[te] = model.predict_proba(X.iloc[te])[:, 1]
    return p
