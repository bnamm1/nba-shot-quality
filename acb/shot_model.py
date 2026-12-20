#!/usr/bin/env python3
"""
Question 1: does the NBA shot model work in the Spanish league?

Trains on NBA 2025-26 shots with inputs both leagues have, then scores the ACB
shots, which it has never seen. Then asks what real defender distance adds, and
whether the NBA project's contest score agrees with it.

Only 10 ACB games have individual shots, so every comparison has an interval
from resampling whole games.

Not used as inputs: `contestLevel` and `contested`. One of their values is
"blocked", which already says the shot missed.
"""

from __future__ import annotations

import json
import sys

import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier
from scipy.stats import rankdata
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score
from sklearn.model_selection import GroupKFold, LeaveOneGroupOut
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from acb_data import FAMILIES, NBA_REPO, RESULTS, load_acb_shots, load_nba_shots

NBA_YEAR = 2025
SEED = 42
N_BOOT = 2000
PARAMS = dict(n_estimators=400, learning_rate=0.02, num_leaves=31, min_child_samples=100,
              subsample=0.7, subsample_freq=1, colsample_bytree=0.8, reg_lambda=5,
              random_state=SEED, n_jobs=-1, verbose=-1)
LOCATION = ["depth", "side", "distance", "value"]
INPUTS = {
    "location": LOCATION,
    "location + shot type": LOCATION + [f"is_{f}" for f in FAMILIES],
    "location + shot type + shot clock":
        LOCATION + [f"is_{f}" for f in FAMILIES] + ["shot_clock"],
}
MAIN = "location + shot type"


def add_types(d: pd.DataFrame) -> pd.DataFrame:
    return d.assign(**{f"is_{f}": d["family"].eq(f).astype(int) for f in FAMILIES})


def logit(p):
    return np.log(p / (1 - p))


def game_samples(games: np.ndarray) -> list[np.ndarray]:
    rng = np.random.default_rng(SEED)
    rows = [np.flatnonzero(games == g) for g in np.unique(games)]
    return [np.concatenate([rows[i] for i in rng.integers(0, len(rows), len(rows))])
            for _ in range(N_BOOT)]


def fast_auc(y: np.ndarray, p: np.ndarray) -> float:
    """Same as roc_auc_score, without its per-call overhead."""
    n1 = y.sum()
    return (rankdata(p)[y == 1].sum() - n1 * (n1 + 1) / 2) / (n1 * (len(y) - n1))


def interval(values) -> list[float]:
    return [float(v) for v in np.percentile(values, [2.5, 97.5])]


def left_out_game(X: pd.DataFrame, y, games) -> np.ndarray:
    """Score each game with a logistic regression fitted on the other nine."""
    X, p = X.fillna(X.median()).to_numpy(float), np.full(len(y), np.nan)
    for tr, te in LeaveOneGroupOut().split(X, y, games):
        m = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
        p[te] = m.fit(X[tr], y[tr]).predict_proba(X[te])[:, 1]
    return p


def nba_contest_score(a: pd.DataFrame) -> pd.Series:
    """Run the NBA project's own contest rule on ACB shots."""
    sys.path.insert(0, str(NBA_REPO))
    from enrich_shots import classify_contest_level
    moving = a["dribblesBefore"].fillna(0).gt(0)
    label = a["complexShotType"].map({
        "catchAndShoot": "jump shot", "offMove": "running jump shot", "leaner": "jump shot",
        "heave": "jump shot", "dribblePullUp": "pullup jump shot",
        "shakeAndRaise": "pullup jump shot", "stepback": "step back jump shot",
        "postFadeaway": "turnaround fadeaway shot", "hook": "turnaround hook shot",
        "floater": "driving floating jump shot", "lob": "alley oop layup shot",
        "tip": "tip layup shot"})
    label = label.mask(a["complexShotType"].eq("layup"),
                       np.where(moving, "driving layup shot", "layup shot"))
    label = label.mask(a["complexShotType"].eq("dunk"),
                       np.where(moving, "driving dunk shot", "dunk shot"))
    return classify_contest_level(pd.DataFrame({
        "description": label, "actionType": "", "subType": label, "shotValue": a["value"],
        "shotDistance": a["distance"], "xLegacy": a["side"] * 10, "yLegacy": a["depth"] * 10,
        "SHOT_CLOCK_APPROX": a["shot_clock"]}))["contest_score"].astype(float)


def main() -> None:
    nba, acb = add_types(load_nba_shots(NBA_YEAR)), add_types(load_acb_shots())
    y, games = acb["made"].to_numpy(), acb["gameId"].to_numpy()
    samples = game_samples(games)
    print(f"NBA shots {len(nba):,}; ACB shots {len(acb):,} in {len(np.unique(games))} games")

    preds, nba_auc, held_out = {}, {}, {}
    for name, cols in INPUTS.items():
        tr, te = next(GroupKFold(5, shuffle=True, random_state=SEED)
                      .split(nba, groups=nba["gameId"]))
        m = LGBMClassifier(**PARAMS).fit(nba[cols].iloc[tr], nba["made"].iloc[tr])
        p = m.predict_proba(nba[cols].iloc[te])[:, 1]
        nba_auc[name] = float(roc_auc_score(nba["made"].iloc[te], p))
        if name == MAIN:
            held_out = {"shots": len(te), "games": int(nba["gameId"].iloc[te].nunique()),
                        "auc": nba_auc[name], "mean_predicted": float(p.mean()),
                        "mean_actual": float(nba["made"].iloc[te].mean())}
        full = LGBMClassifier(**PARAMS).fit(nba[cols], nba["made"])
        preds[f"NBA model: {name}"] = full.predict_proba(acb[cols])[:, 1]

    base = preds[f"NBA model: {MAIN}"]
    acb["p_nba"] = base
    z = pd.DataFrame({"nba": logit(base)})
    defender = pd.DataFrame({
        "gap": np.log1p(acb["closestDefDist"]),
        "gap_x_distance": np.log1p(acb["closestDefDist"]) * acb["distance"]})
    preds["NBA model, rescaled on ACB"] = left_out_game(z, y, games)
    preds["NBA model + defender distance"] = left_out_game(z.join(defender), y, games)
    preds["ACB only: location + shot type"] = left_out_game(
        acb[INPUTS[MAIN]], y, games)
    preds["SkillCorner shotQuality"] = (acb["shotQuality"] / 100).to_numpy()

    rows = []
    for name, p in preds.items():
        ok = np.isfinite(p)
        assert ok.all(), f"{name} left shots unscored"
        auc = [fast_auc(y[i], p[i]) for i in samples]
        lo, hi = interval(auc)
        rows.append({"model": name, "auc": roc_auc_score(y, p), "auc_lo": lo, "auc_hi": hi,
                     "log_loss": log_loss(y, p), "brier": brier_score_loss(y, p),
                     "mean_predicted": p.mean(), "mean_actual": y.mean()})
    table = pd.DataFrame(rows)
    table.round(4).to_csv(RESULTS / "model_comparison.csv", index=False)
    print(table.round(3).to_string(index=False))

    def gain(a: str, b: str) -> dict:
        pa, pb = preds[a], preds[b]
        d = [fast_auc(y[i], pb[i]) - fast_auc(y[i], pa[i]) for i in samples]
        return {"auc_gain": float(roc_auc_score(y, pb) - roc_auc_score(y, pa)),
                "ci": interval(d)}

    score = nba_contest_score(acb)
    gap = acb["closestDefDist"]
    contest = {"all shots": float(score.corr(-gap, method="spearman"))}
    for label, keep in (("twos", acb["value"].eq(2)), ("threes", acb["value"].eq(3))):
        contest[label] = float(score[keep].corr(-gap[keep], method="spearman"))
    by_score = (pd.DataFrame({"label": np.select([score >= 2, score == 1],
                                                 ["likely_contested", "borderline"], "likely_open"),
                              "value": acb["value"], "gap": gap, "made": acb["made"]})
                .groupby(["value", "label"]).agg(shots=("gap", "size"),
                                                 median_defender_feet=("gap", "median"),
                                                 fg_pct=("made", "mean")).reset_index())
    by_score.round(3).to_csv(RESULTS / "contest_rule_check.csv", index=False)

    buckets = (acb.assign(gap_feet=pd.cut(gap, [0, 2, 4, 6, 100], labels=["0-2", "2-4", "4-6", "6+"]))
               .groupby(["value", "gap_feet"], observed=True)
               .agg(shots=("made", "size"), actual_fg=("made", "mean"),
                    nba_model_fg=("p_nba", "mean")).reset_index())
    buckets.round(3).to_csv(RESULTS / "defender_distance.csv", index=False)

    # One row per team per game, for the "winning" script.
    v = acb["value"]
    (acb.assign(expected=preds["NBA model, rescaled on ACB"] * v, actual=acb["made"] * v)
     .groupby(["gameId", "offTeamId"], as_index=False)
     .agg(shots=("made", "size"), expected=("expected", "sum"), actual=("actual", "sum"))
     .round(3).to_csv(RESULTS / "game_expected_points.csv", index=False))

    by_value = {str(k): {"shots": len(g), "actual": float(g["made"].mean()),
                         "nba_model": float(g["p_nba"].mean())}
                for k, g in acb.groupby("value")}
    out = {
        "n_nba": len(nba), "n_acb": len(acb), "n_games": len(np.unique(games)),
        "nba_held_out_auc": nba_auc,
        "nba_held_out": held_out,
        "acb_by_shot_value": by_value,
        "defender_distance_vs_nba_model": gain("NBA model, rescaled on ACB",
                                               "NBA model + defender distance"),
        "nba_model_vs_acb_only": gain("ACB only: location + shot type", f"NBA model: {MAIN}"),
        "shot_clock_vs_main": gain(f"NBA model: {MAIN}",
                                   "NBA model: location + shot type + shot clock"),
        "contest_rule_spearman": contest,
    }
    (RESULTS / "shot_model.json").write_text(json.dumps(out, indent=2) + "\n")
    print(json.dumps(out, indent=1))
    print(buckets.round(3).to_string(index=False))
    print(by_score.round(3).to_string(index=False))


if __name__ == "__main__":
    main()
