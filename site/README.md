# Shot quality site

A static site that explains the project's results. It lives in this repo because
its numbers come directly from the results files here, so one pull request can
update the analysis, the data and the site together.

There's no server or database. The site loads three JSON files and needs none of the
Git LFS data to run or build.

## Run it

Requires Node 20.19+ or 22.12+. From the repo root:

```bash
npm --prefix site ci
npm --prefix site run dev
```

Then open http://127.0.0.1:5178. `npm --prefix site run build` checks the types and
writes the finished site to `site/dist/`, which isn't committed. The build uses
relative paths, so it can be hosted from any folder.

## Update the numbers

Use the Python environment from the main README. The analysis scripts need the
enriched shot data from Git LFS. `new_season_results.py` also needs the raw files for
the paper's season and the newest one (see `raw_data/README.md`). From the repo root, run:

```bash
python same_season_spoe.py            # ~6 min: same-season SPOE, every season
python spoe_gap_test.py               # ~2 min: why the paper's SPOE methods disagree
python new_season_results.py          # ~3 min: model, team and player results for the newest season
python site/scripts/export_data.py    # checks everything, then writes site/public/data/
```

The Spanish league section has its own scripts and export. Run these only when `acb/`
changes (see [`acb/README.md`](../acb/README.md)):

```bash
python acb/fetch_data.py              # first time only: downloads the source data
python acb/shot_model.py              # ~20 sec
python acb/player_spoe.py
python acb/team_winning.py
python site/scripts/export_acb.py     # checks the text still holds, then writes acb.json
```

- If only the paper's results changed, the last command is enough. If the enriched
  data, `spoe_analysis.py` or Model B changed, run all four in order.
- The first two write only to `same_season_spoe/`, and the third writes only to
  `new_season/`. None of them change the paper's files.
- Don't edit `site/public/data/*.json` by hand. Commit it with the results it came from.
- The export stops if a check fails, such as a missing team, a split player, win
  totals that don't add up or a team example that's no longer true. Find out why
  before changing a check: some are tied to published numbers on purpose.
- `model_b.py` runs the Model B notebook's setup cells by position. If cells are
  added or moved, update the positions at the top of that file.
- The export reads some numbers from the Model B notebook's saved output, so keep
  that output when you commit the notebook.

## Add a season

The paper's results always stay on 2013–14 through 2024–25. Newer seasons are
labeled "Updated analysis." Seasons are named by their starting year, so 2026
means 2026–27. Run these steps from the repo root:

1. Download the new season's raw file (see `raw_data/README.md`). Make sure it has
   all 1,230 games, 82 for each team. Also look for new shot labels, columns or event
   types. 2025–26 added "Heave" events, explained in `seasons.py`.
2. Make sure `team_defensive_stats.csv` includes the season before the new one. It
   currently ends with 2024–25, and **this repo doesn't have a script to update it**.
   Add 2025–26 before starting 2026–27.
3. Process only the new season:
   `python enrich_shots.py --seasons 2026 --out-dir enriched_data`
4. Check the shot clock against NBA.com. Save the results outside
   `shot_clock_validation/` so its summary doesn't change:
   `python validate_shot_clock.py --seasons 2026 --out-dir /tmp/clock-2026`.
   Downloaded data is still saved in `shot_clock_validation/cache/`.
5. Change `LATEST_SEASON` in `seasons.py`. Don't change the `PAPER_` settings. Then
   run `python update_player_names.py`.
6. Run the four commands above. Results for earlier seasons shouldn't change, so
   compare them with Git. If they're different, find out why before continuing.
7. Review the new results and text in both languages. The export stops if the
   results no longer support the text.

The site shows team results and shot values only for the paper's season and the
newest one. Adding 2026–27 would replace 2025–26 in those sections unless
`new_season_results.py` and the export are changed to keep both. Player results
include every season.

## Where the numbers come from

| Label on the site | Source |
|---|---|
| Submitted paper | Model B results, team results and the published 12-season table |
| Updated analysis | `same_season_spoe/` and `new_season/`, created after the paper was submitted |
| Updated analysis, "Does it work in Spain?" | `acb/results/`. Different data and a simpler method, so don't mix it into the NBA charts |
| League averages | Actual 2024–25 shooting results, not model output |

Keep these labels when adding results, so the paper's numbers and later work don't
get mixed up.

Some reference text is written by hand, including the 68% accuracy from a 2019
study, the 7.05 million events and the number of inputs. Most of it is in
`src/i18n/`; input counts are also in `src/components/Paper.tsx`. Update it when
the methods change.

## English and Korean

All the site's text is in `src/i18n/`: English in `en.tsx` and Korean in `ko.tsx`.
To change the text, **update both files**. The build fails if a required piece of
Korean text is missing, but it can't tell when a translation is out of date or
unclear. Have a Korean speaker review any changes.

- `?lang=ko` or `?lang=en` in the address opens the site in that language. Otherwise,
  it uses the visitor's last choice, then their browser's language.
- Numbers that come from the data are passed into the text, so both languages match.
- Player names stay in English so they match the search box. Korean team names are
  in `ko.tsx`.
- In Korean, only main headings, short labels on the court and a few key numbers use
  handwriting. Everything else uses a clear font, which is easier to read when it's small.
- The Korean font loads only in Korean. Keep the `@fontsource/gaegu/700.css` import in
  `src/i18n/index.tsx`: it's split into small files, so visitors don't have to
  download the whole font.

## Where things are

| Path | What it does |
|---|---|
| `scripts/export_data.py` | Turns results into the site's JSON and checks them |
| `scripts/export_acb.py` | The same for the Spanish league section |
| `src/data.ts` | Data types, loading and number formatting |
| `src/i18n/` | English and Korean text, and the language button |
| `src/components/charts.tsx` | Reusable charts |
| `src/components/` | One file for each main section, plus shared pieces |
| `src/styles.css` | Colors, type and layout, in light and dark mode |
| `src/config.ts` | Optional author name and repository link |

## Checks and publishing

[`.github/workflows/site.yml`](../.github/workflows/site.yml) checks the types and
builds the site on every pull request that changes `site/` or the workflow. It
doesn't download Git LFS data or rerun the data export, so run
`export_data.py` yourself when results change.

**Merging a change to `site/` into `main` publishes it**, usually within a few minutes.
Check the text in both languages before merging. Other merges don't publish anything.

To publish by hand, go to **Actions > Site > Run workflow**, choose `main` and run it.
On any other branch, it builds the site but doesn't publish it. In the repo's
**Settings > Pages**, keep **Source** set to **GitHub Actions**.

The site is published at https://bnamm1.github.io/nba-shot-quality/. To undo a bad
update, revert it on `main`, which publishes the earlier version.

`index.html` asks search engines not to list the site. Remove that line when people
should be able to find it through search. It doesn't make the site private.
