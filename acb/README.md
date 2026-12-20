# Shot quality in the Spanish Liga ACB, 2025-26

Added after the paper. Applies this project's approach to Spain's top league, using [SkillCorner's open basketball data](https://github.com/SkillCorner/opendata-basketball).

## What the data allows

| Data | Covers | Used for |
|---|---|---|
| Individual shots, with defender distance and a real shot clock | 10 games, 1,313 shots after filtering | Shot model |
| Season shooting totals per player, offense only | 293 of 327 games, 38,029 attempts | Skill vs. luck, team offense |
| Final scores and league table (Wikipedia, citing acb.com) | All 306 regular-season games | Wins |

## Results

### 1. The NBA shot model carries over, but 10 games is a small test

Models were trained on 219,099 NBA shots from 2025-26 and tested on ACB shots they had never seen. AUC measures how well a model ranks makes above misses: 0.5 is guessing, 1 is perfect.

| Model | AUC on ACB shots (95% interval) |
|---|---|
| NBA model: location | 0.622 (0.599-0.642) |
| NBA model: location + shot type | 0.625 (0.597-0.650) |
| NBA model: location + shot type + shot clock | 0.628 (0.602-0.651) |
| Trained on ACB only | 0.617 (0.603-0.635) |
| NBA model, rescaled on ACB | 0.618 (0.589-0.647) |
| NBA model + real defender distance | 0.641 (0.621-0.662) |
| SkillCorner's own `shotQuality` | 0.708 (0.695-0.720) |

- On NBA games it had not seen, the location + shot type model scores 0.659.
- It predicts 45.6% of ACB shots go in; 45.5% did. It is 1.2 points low on twos and 2.1 points high on threes.
- Defender distance adds 0.022 AUC over the rescaled model, but the interval (-0.002 to +0.046) includes zero. More games are needed to settle it.
- SkillCorner does not document how `shotQuality` is built, so it may use information the other models do not have. It is not a like-for-like benchmark.

**The NBA project's contest rule** guesses how contested a shot is from its description. Against real defender distance, its rank correlation is 0.34 on threes and -0.02 on twos: some signal on threes, none on twos. ACB shot types had to be translated into NBA labels first, so this is an approximate test.

### 2. Some players really are better shooters than their shots suggest

SPOE is points scored above what an average ACB player would score on the same shots.

| | Players (100+ shots) | Share of the spread that is skill (95% interval) |
|---|---|---|
| ACB 2025-26 | 172 | 47% (34-56%) |
| NBA 2025-26, cut to ACB shot counts | 427 | 39% (29-47%) |
| NBA 2025-26, all shots | 427 | 61% (54-67%) |

- At similar shot counts the two leagues look alike. ACB players take fewer shots, so one season says less about each of them.
- 25 of 172 players are distinguishable from average (14 above, 11 below). About 9 would be by chance alone.
- 19 of those 25 (9 above, 10 below) get the same verdict when "expected" is based on contest level or shot type instead of location. They are marked in `results/player_spoe.csv`. Highest: Kevin Punter, +61 points on 283 shots.
- There is only one ACB season, so year-to-year carryover cannot be tested. With the same method, NBA players' results correlate at 0.59 from 2024-25 to 2025-26.

### 3. Winning teams made more of their shots; they did not take better ones

| Season measure, 18 teams | Correlation with wins (95% interval) |
|---|---|
| Shot generation (expected points per shot) | 0.07 (-0.44 to 0.51) |
| Shot-making (points per shot above expected) | 0.58 (0.37 to 0.79) |

- ACB teams barely differ in shot generation: the spread in shot-making is about five times larger. Generation here sees only five court zones, so it misses openness.
- This is half the picture. The data has no defensive side, so the NBA project's expected wins from shot quality **cannot** be reproduced for ACB.
- The win formula itself works: with real points and the NBA exponent of 14 it is off by 1.6 wins per team on average. The best ACB exponent is 11.3, with almost no improvement (1.5 wins).
- In the 10 games with shot data, the team with more expected points outscored its opponent from the field in 7. That is too few to conclude anything.

## Differences from the NBA project

- **Fewer model inputs:** only those both leagues have. Shooter and team identity are left out, as in the paper.
- **Season "expected" values** use league FG% in five zones, because the totals do not list individual shots. A player's own shots are excluded from their baseline. 3.1% of attempts fall outside those zones and are left out.
- **Fouled misses are not attempts**, matching box scores and the NBA data.
- **`contestLevel` and `contested` are not model inputs.** One level is "blocked", which gives away the result. The contest check in part 2 does use `contested`.
- **Scores:** one game on Wikipedia's results grid (Andorra v Breogán) is 10 points off the league table. The table's totals are used; the winner is the same.

## Run it

From the repo root, using the Python environment from the main README. The NBA comparison needs the 2024 and 2025 files in `enriched_data/` (Git LFS).

```bash
python acb/fetch_data.py             # downloads about 34 MB to acb/data/, which is not committed
python acb/shot_model.py             # about 20 seconds; writes the game file team_winning.py needs
python acb/player_spoe.py
python acb/team_winning.py
python site/scripts/export_acb.py    # updates the site's "Does it work in Spain?" section
```

| File | Purpose |
|---|---|
| `fetch_data.py` | Downloads the source data, pinned to the versions used here |
| `acb_data.py` | Loads and checks the ACB data, and the NBA shots used for comparison |
| `shot_model.py`, `player_spoe.py`, `team_winning.py` | Results 1, 2 and 3 |
| `results/` | Output tables |

## Sources

- SkillCorner Open Data, MIT license. They ask to be credited.
- Wikipedia, [2025-26 ACB season](https://en.wikipedia.org/wiki/2025%E2%80%9326_ACB_season), CC BY-SA.
