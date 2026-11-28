#!/usr/bin/env python3
"""
Turn the project's result files into the JSON the site loads.

Every number on the site comes from a results file or a saved notebook output,
and the export stops if a check fails. Nothing outside site/public/data is
written.

Usage (from the repo root):
    python site/scripts/export_data.py
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import numpy as np
import pandas as pd

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "site" / "public" / "data"
NEW = REPO / "same_season_spoe"
NOTEBOOK = REPO / "NBA_Shot_Quality_Modeling_XGB_CatBoost_NO_PRIOR.ipynb"
LATEST = 2024

TEAMS = {
    "ATL": "Atlanta", "BOS": "Boston", "BKN": "Brooklyn", "CHA": "Charlotte",
    "CHI": "Chicago", "CLE": "Cleveland", "DAL": "Dallas", "DEN": "Denver",
    "DET": "Detroit", "GSW": "Golden State", "HOU": "Houston", "IND": "Indiana",
    "LAC": "LA Clippers", "LAL": "LA Lakers", "MEM": "Memphis", "MIA": "Miami",
    "MIL": "Milwaukee", "MIN": "Minnesota", "NOP": "New Orleans",
    "NYK": "New York", "OKC": "Oklahoma City", "ORL": "Orlando",
    "PHI": "Philadelphia", "PHX": "Phoenix", "POR": "Portland",
    "SAC": "Sacramento", "SAS": "San Antonio", "TOR": "Toronto", "UTA": "Utah",
    "WAS": "Washington",
}


def check(ok: bool, message: str) -> None:
    if not ok:
        raise SystemExit(f"EXPORT STOPPED: {message}")


def r(x, d=1):
    return None if x is None or pd.isna(x) else round(float(x), d)


def notebook_text() -> str:
    cells = json.loads(NOTEBOOK.read_text())["cells"]
    return "\n".join("".join(o.get("text", [])) for c in cells
                     for o in c.get("outputs", []))


def find(pattern: str, text: str) -> float:
    m = re.search(pattern, text)
    check(m is not None, f"notebook output not found: {pattern}")
    return float(m.group(1).replace(",", ""))


def season_rows(ps: pd.DataFrame) -> dict:
    """Published 12-season table, summed by personId (SPOE is additive)."""
    g = ps.groupby(["season_year", "personId"]).agg(
        n=("n_shots", "sum"), spoe=("spoe", "sum"))
    return g.to_dict("index")


def export_players() -> dict:
    ps = pd.read_csv(NEW / "player_season_spoe.csv")
    check(not ps.duplicated(["season_year", "personId"]).any(), "split player")
    check(ps["playerName"].notna().all(), "missing player name")
    check(ps["season_year"].nunique() == 12, "expected 12 seasons")

    twelve = season_rows(pd.read_csv(REPO / "spoe_analysis/player_season_spoe.csv"))
    paper = (pd.read_csv(REPO / "player_points_vs_expected_insample_no_prior.csv")
             .groupby("personId")
             .agg(n=("total_shots", "sum"), spoe=("points_diff", "sum"))
             .to_dict("index"))

    people = (ps.sort_values("season_year").groupby("personId")["playerName"].last())
    index = {pid: i for i, pid in enumerate(people.index)}
    sig = {"above": 1, "below": -1, "not distinguishable": 0}

    rows, matched = [], 0
    for x in ps.itertuples():
        # Only compare methods when both counted exactly the same shots.
        t = twelve.get((x.season_year, x.personId))
        t_spoe = t["spoe"] if t and t["n"] == x.n_shots else None
        p_spoe = None
        if x.season_year == LATEST:
            p = paper.get(x.personId)
            p_spoe = p["spoe"] if p and p["n"] == x.n_shots else None
            matched += p_spoe is not None and t_spoe is not None
        rows.append([index[x.personId], int(x.season_year), int(x.n_shots),
                     int(x.actual), r(x.expected), r(x.spoe), r(x.ci_lo),
                     r(x.ci_hi), sig[x.significant], r(p_spoe), r(t_spoe)])

    n_latest = int((ps["season_year"] == LATEST).sum())
    check(matched >= 400, f"only {matched} players match across all three methods")

    out = {"columns": ["player", "season", "shots", "actual", "expected", "spoe",
                       "lo", "hi", "sig", "paper", "twelve"],
           "players": people.tolist(), "rows": rows}
    (OUT / "players.json").write_text(
        json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    return {"matched": int(matched), "latest": n_latest}


def export_teams() -> list[dict]:
    t = pd.read_csv(REPO / "season_standings_no_prior.csv").set_index("teamTricode")
    check(set(t.index) == set(TEAMS), "team list does not match")
    check(int(t["wins_actual"].sum()) == 1230, "actual wins must total 1,230")
    check(abs(t["fg_only_wins"].sum() - 1230) < 1e-6, "FG-only wins must total 1,230")

    g = pd.read_csv(REPO / "team_game_points_no_prior.csv")
    total = g.groupby("gameId")["shots"].transform("sum")
    g["opp_shots"] = total - g["shots"]
    shots = g.groupby("teamTricode")[["shots", "opp_shots"]].sum()
    check((g.groupby("gameId").size() == 2).all(), "each game needs two teams")

    t["off_pps"] = t["pts_scored_exp"] / shots["shots"]
    t["def_pps"] = t["pts_allowed_exp"] / shots["opp_shots"]
    ranks = {
        "offTotalRank": t["pts_scored_exp"].rank(ascending=False),
        "offPpsRank": t["off_pps"].rank(ascending=False),
        "defTotalRank": t["pts_allowed_exp"].rank(),
        "defPpsRank": t["def_pps"].rank(),
    }
    return [{
        "code": c, "name": TEAMS[c],
        "expWins": r(x.pyth_wins_exp), "wins": int(x.wins_actual),
        "fgWins": r(x.fg_only_wins),
        "expFor": r(x.pts_scored_exp, 0), "expAgainst": r(x.pts_allowed_exp, 0),
        "offPps": r(x.off_pps, 3), "defPps": r(x.def_pps, 3),
        "ownSpoe": r(x.pts_scored_actual - x.pts_scored_exp, 0),
        "oppSpoe": r(x.pts_allowed_actual - x.pts_allowed_exp, 0),
        **{k: int(v[c]) for k, v in ranks.items()},
    } for c, x in t.iterrows()]


def check_examples(teams: list[dict]) -> None:
    """The reasons shown on the example buttons in Winning.tsx must stay true."""
    t = pd.DataFrame(teams).set_index("code")
    gap = t["wins"] - t["expWins"]
    check(gap.abs().idxmax() == "TOR", "Toronto no longer has the biggest gap")
    check(t.loc["ORL", "defTotalRank"] == 1 and t.loc["ORL", "offTotalRank"] >= 21,
          "Orlando's expected wins are no longer defense-driven")
    check(t["ownSpoe"].idxmax() == "PHX", "Phoenix no longer shoots best vs. expected")
    check(gap.idxmax() == "LAL", "the Lakers no longer have the most wins above expected")
    check(abs(gap["OKC"]) <= 1.5, "Oklahoma City is no longer a close match")


def export_zones() -> list[dict]:
    """League averages by area, 2024-25: real results, not model output."""
    d = pd.read_csv(REPO / f"enriched_data/nbastatsv3_{LATEST}_enriched_shots.csv",
                    usecols=["xLegacy", "yLegacy", "shotDistance", "shotValue",
                             "shotResult"])
    made = d["shotResult"].str.lower().eq("made")
    two = d["shotValue"].eq(2)
    corner = ~two & d["xLegacy"].abs().ge(220) & d["yLegacy"].le(50)
    zone = np.select(
        [two & d["shotDistance"].le(3), two & d["shotDistance"].le(13), two, corner],
        ["rim", "short", "long2", "corner3"], default="above3")
    names = {"rim": "At the rim", "short": "Short two", "long2": "Long two",
             "corner3": "Corner three", "above3": "Above-the-break three"}
    out = []
    for key, name in names.items():
        m = zone == key
        value = 2 if key in ("rim", "short", "long2") else 3
        out.append({"key": key, "name": name, "value": value,
                    "fg": r(made[m].mean(), 4),
                    "pps": r(made[m].mean() * value, 3),
                    "share": r(m.mean(), 4)})
    check(abs(sum(z["share"] for z in out) - 1) < 1e-3, "zones must cover all shots")
    return out


def export_model() -> dict:
    res = pd.read_csv(REPO / "model_results_no_prior.csv").set_index("model")
    model_a = pd.read_csv(REPO / "model_results.csv").set_index("model")
    y2y = pd.read_csv(REPO / "year_to_year_temporal_validation_results_no_prior.csv")
    text = notebook_text()
    tn = find(r"Correct Misses\):\s+([\d,]+)", text)
    fp = find(r"Actually Missed\):\s+([\d,]+)", text)
    n_test = find(r"Total Test Samples:\s+([\d,]+)", text)
    bins = re.findall(r"^\s+(0\.\d{3}) \|\s+(0\.\d{3}) \| ~", text, re.M)
    check(len(bins) == 10, f"expected 10 calibration bins, found {len(bins)}")
    return {
        "auc": r(res.loc["lightgbm", "test_roc_auc"], 4),
        "accuracy": r(res.loc["lightgbm", "test_accuracy"], 4),
        "alwaysMiss": r((tn + fp) / n_test, 4), "testShots": int(n_test),
        "calibrationMae": find(r"MAE \(binned\):\s+([\d.]+)", text),
        "calibration": [[float(a), float(b)] for a, b in bins],
        "ladder": [
            {"name": "Shot location only",
             "auc": find(r"Location features alone: AUC = ([\d.]+)", text)},
            {"name": "Location + game time",
             "auc": find(r"Top-tier features alone: AUC = ([\d.]+)", text)},
            {"name": "Full model", "auc": r(res.loc["lightgbm", "test_roc_auc"], 4)},
            {"name": "Full model + who is shooting",
             "auc": r(model_a.loc["lightgbm", "test_roc_auc"], 4)},
        ],
        "models": [{"name": k, "auc": r(v, 4)}
                   for k, v in res["test_roc_auc"].items()],
        "yearToYear": [{"fold": x.fold.replace("->", "→"), "auc": r(x.auc, 4)}
                       for x in y2y.itertuples()],
    }


def export_paper_luck() -> dict:
    """The skill-vs-luck numbers as published (12-season method)."""
    ps = pd.read_csv(REPO / "spoe_analysis/player_season_spoe.csv")
    rate, s2 = ps["spoe_per_shot"], (ps["se_per_shot"] ** 2).mean()
    tau2 = rate.var(ddof=1) - s2
    tiers = pd.read_csv(REPO / "spoe_analysis/spoe_reliability_by_volume.csv")
    out = {
        "n": len(ps), "reliability": r(tau2 / (tau2 + s2), 4),
        "notDistinguishable": int(ps["significant"].eq("not distinguishable").sum()),
        "tiers": [{"min": int(x.tier.lstrip(">=")), "r": r(x.r, 4)}
                  for x in tiers.itertuples()],
    }
    check(out["n"] == 4691 and abs(out["reliability"] - 0.575) < 0.001,
          "published skill-vs-luck numbers changed")
    return out


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    summary = json.loads((NEW / "summary.json").read_text())
    gap = json.loads((NEW / "gap_test.json").read_text())
    drift = pd.read_csv(NEW / "label_drift.csv")
    check(len(drift) == 12, "label drift needs 12 seasons")

    teams = export_teams()
    check_examples(teams)
    df = pd.DataFrame(teams)
    corr = float(df["expWins"].corr(df["wins"]))
    check(round(corr, 2) == 0.65, f"team correlation is {corr:.3f}, expected 0.65")

    site = {
        "coverage": export_players(),
        "model": export_model(),
        "zones": export_zones(),
        "teams": teams,
        "teamFit": {"r": r(corr, 3), "r2": r(corr ** 2, 3),
                    "mae": r((df["expWins"] - df["wins"]).abs().mean())},
        "updated": summary,
        "paperLuck": export_paper_luck(),
        "gap": gap,
        "labelDrift": [{"season": x.season, "share": r(x.share_pct),
                        "fg": r(x.fg_pct)} for x in drift.itertuples()],
    }
    (OUT / "site.json").write_text(
        json.dumps(site, ensure_ascii=False, separators=(",", ":")))

    for f in sorted(OUT.glob("*.json")):
        print(f"{f.name}: {f.stat().st_size / 1024:.0f} KB")
    print("coverage:", site["coverage"])
    print("all checks passed")


if __name__ == "__main__":
    main()
