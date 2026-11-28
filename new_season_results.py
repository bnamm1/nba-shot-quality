#!/usr/bin/env python3
"""
Results for LATEST_SEASON, kept separate from the paper's.

1. Model test: train the paper's Model B exactly as the paper did (80% of
   2024-25), then score every shot in the new season, which it has never seen.
2. Team results: within the new season, score each shot with a Model B that
   hasn't seen it (5-fold), then use the paper's expected-wins formula. The paper
   scored most shots with a model that had trained on them, so the same method is
   also run on 2024-25 to show how much that difference matters.
3. Player skill: do players who beat expectations in the paper's season do it
   again? Uses same_season_spoe/, so run same_season_spoe.py first.

Shots affected by the team-heave rule are left out (see seasons.py). Win-loss
records are real final scores. Writes only to new_season/.

Usage:
    python new_season_results.py
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.calibration import calibration_curve
from sklearn.metrics import accuracy_score, brier_score_loss, log_loss, roc_auc_score

import spoe_analysis as base
from model_b import five_folds, lightgbm_params, load_season, make_model, out_of_fold
from seasons import LATEST_SEASON, PAPER_SEASON, season_label

REPO = Path(__file__).resolve().parent
OUT_DIR = REPO / "new_season"
PYTH_EXP = 14


def evaluate(y, p, threshold: float) -> dict:
    actual, predicted = calibration_curve(y, p, n_bins=10)
    return {
        "n_shots": len(y),
        "auc": float(roc_auc_score(y, p)),
        "accuracy": float(accuracy_score(y, p >= threshold)),
        "always_miss": float(1 - y.mean()),
        "log_loss": float(log_loss(y, p)),
        "brier": float(brier_score_loss(y, p)),
        "calibration_mae": float(np.abs(actual - predicted).mean()),
        "mean_predicted": float(p.mean()), "mean_actual": float(y.mean()),
        "calibration": [[float(a), float(b)] for a, b in zip(predicted, actual)],
    }


def real_wins(year: int) -> pd.Series:
    """Actual wins from each game's final score, free throws included."""
    raw = pd.read_csv(REPO / f"raw_data/nbastatsv3_{year}.csv", low_memory=False,
                      usecols=["gameId", "teamTricode", "location", "scoreHome", "scoreAway"])
    sides = raw.dropna(subset=["teamTricode", "location"])
    home = sides[sides["location"] == "h"].groupby("gameId")["teamTricode"].first()
    away = sides[sides["location"] == "v"].groupby("gameId")["teamTricode"].first()
    final = (raw.dropna(subset=["scoreHome", "scoreAway"]).groupby("gameId")
             .tail(1).set_index("gameId")[["scoreHome", "scoreAway"]])
    games = pd.concat([home.rename("home"), away.rename("away"), final], axis=1).dropna()
    winner = games["home"].where(games["scoreHome"] > games["scoreAway"], games["away"])
    assert len(games) == 1230, f"expected 1,230 games, found {len(games)}"
    return winner.value_counts().rename("wins_actual")


def team_results(ns: dict, params: dict, year: int) -> tuple[pd.DataFrame, dict]:
    df, X, y = ns["df"], ns["X"], ns["y"]
    p = out_of_fold(X, y, ns["preprocess_dense"], params, five_folds(X, y))
    value = df["shotValue"].astype(float)
    game = (df.assign(exp=p * value, act=y * value)
            .groupby(["gameId", "teamTricode"], as_index=False)
            .agg(exp=("exp", "sum"), act=("act", "sum"), shots=("exp", "size")))
    both = game.merge(game, on="gameId", suffixes=("", "_opp"))
    both = both[both["teamTricode"] != both["teamTricode_opp"]]
    assert len(both) == 2460, "each of the 1,230 games needs two teams"
    both["fg_win"] = np.select([both["act"] > both["act_opp"], both["act"] == both["act_opp"]],
                               [1.0, 0.5], default=0.0)
    t = both.groupby("teamTricode").agg(
        games=("gameId", "nunique"), shots=("shots", "sum"), opp_shots=("shots_opp", "sum"),
        pts_scored_exp=("exp", "sum"), pts_allowed_exp=("exp_opp", "sum"),
        pts_scored_actual=("act", "sum"), pts_allowed_actual=("act_opp", "sum"),
        fg_only_wins=("fg_win", "sum"))
    f, a = t["pts_scored_exp"] ** PYTH_EXP, t["pts_allowed_exp"] ** PYTH_EXP
    t["pyth_wins_exp"] = t["games"] * f / (f + a)
    t = t.join(real_wins(year))
    assert len(t) == 30 and t["games"].eq(82).all() and t["wins_actual"].sum() == 1230

    r = float(t["pyth_wins_exp"].corr(t["wins_actual"]))
    fit = {"season": season_label(year), "auc": float(roc_auc_score(y, p)), "r": r, "r2": r * r,
           "mae": float((t["pyth_wins_exp"] - t["wins_actual"]).abs().mean())}
    return t.sort_values("pyth_wins_exp", ascending=False), fit


def player_carryover() -> dict:
    ps = pd.read_csv(REPO / "same_season_spoe/player_season_spoe.csv")
    a, b = (ps[ps["season_year"] == y].set_index("personId") for y in (PAPER_SEASON, LATEST_SEASON))
    cols = ["playerName", "n_shots", "spoe", "spoe_per_shot", "significant"]
    both = a[cols].join(b[cols], how="inner", lsuffix="_before", rsuffix="_after")

    links = []
    for lo in (100, 200, 400, 600, 800):
        s = both[(both["n_shots_before"] >= lo) & (both["n_shots_after"] >= lo)]
        pairs = pd.DataFrame({"personId": s.index, "spoe_per_shot_x": s["spoe_per_shot_before"],
                              "spoe_per_shot_x1": s["spoe_per_shot_after"]})
        lo_ci, hi_ci = base.clustered_bootstrap_r(pairs)
        links.append({"min_shots": lo, "n_players": len(s), "ci_lo": lo_ci, "ci_hi": hi_ci,
                      "r": float(s["spoe_per_shot_before"].corr(s["spoe_per_shot_after"]))})

    groups = {}
    for result in ("above", "below", "not distinguishable"):
        g = both[both["significant_before"] == result]
        groups[result] = {
            "n_before": int(a["significant"].eq(result).sum()), "n_returned": len(g),
            "positive_after": int((g["spoe_after"] > 0).sum()),
            **{f"{k}_after": int(g["significant_after"].eq(k).sum())
               for k in ("above", "below")},
        }
    return {"links": links, "groups": groups}


def main() -> None:
    assert LATEST_SEASON > PAPER_SEASON, "there is no season after the paper yet"
    OUT_DIR.mkdir(exist_ok=True)
    params = lightgbm_params()
    saved = pd.read_csv(REPO / "model_results_no_prior.csv").set_index("model").loc["lightgbm"]
    threshold = float(saved["best_threshold"])

    paper = load_season(PAPER_SEASON)
    model = make_model(paper["preprocess_dense"], params).fit(paper["X_train"], paper["y_train"])
    held_out = evaluate(paper["y_test"], model.predict_proba(paper["X_test"])[:, 1], threshold)
    for key, col in (("auc", "test_roc_auc"), ("accuracy", "test_accuracy")):
        assert abs(held_out[key] - saved[col]) < 1e-4, (
            f"rebuilt paper model has {key} {held_out[key]:.4f}, not {saved[col]:.4f}")
    print(f"rebuilt the paper's model: AUC {held_out['auc']:.4f} matches", flush=True)

    new = load_season(LATEST_SEASON)
    unseen = evaluate(new["y"], model.predict_proba(new["X"])[:, 1], threshold)
    print(f"on {season_label(LATEST_SEASON)}: AUC {unseen['auc']:.4f}, "
          f"accuracy {unseen['accuracy']:.4f}, always miss {unseen['always_miss']:.4f}, "
          f"calibration MAE {unseen['calibration_mae']:.4f}, "
          f"predicted {unseen['mean_predicted']:.4f} vs actual {unseen['mean_actual']:.4f}", flush=True)

    _, paper_fit = team_results(paper, params, PAPER_SEASON)
    teams, fit = team_results(new, params, LATEST_SEASON)
    for f in (paper_fit, fit):
        print(f"teams {f['season']} (unseen shots): AUC {f['auc']:.4f}, r={f['r']:.3f}, "
              f"r2={f['r2']:.3f}, MAE={f['mae']:.1f}")

    carry = player_carryover()
    teams.round(4).to_csv(OUT_DIR / "teams.csv")
    (OUT_DIR / "summary.json").write_text(json.dumps({
        "season": LATEST_SEASON, "paper_season": PAPER_SEASON,
        "model": {"paper_held_out": held_out, "new_season": unseen},
        "team_fit": {"new_season": fit, "paper_season_same_method": paper_fit},
        "players": carry,
    }, indent=2) + "\n")
    print(json.dumps(carry, indent=1))


if __name__ == "__main__":
    main()
