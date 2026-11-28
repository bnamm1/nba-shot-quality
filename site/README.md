# Shot quality site

A static site that explains the project's results. It lives in this repo because
its numbers come directly from the results files here, so one pull request can
update the analysis, the data and the site together.

There's no server or database. The site loads two JSON files and needs none of the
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
enriched shot data from Git LFS. From the repo root, run:

```bash
python same_season_spoe.py            # ~6 min: same-season SPOE, all 12 seasons
python spoe_gap_test.py               # ~2 min: why the SPOE methods disagree
python site/scripts/export_data.py    # checks everything, then writes site/public/data/
```

- If only the paper's results changed, the last command is enough. If the enriched
  data, `spoe_analysis.py` or Model B changed, run all three.
- The first two write only to `same_season_spoe/`. None of them change the paper's files.
- Don't edit `site/public/data/*.json` by hand. Commit it with the results it came from.
- The export stops if a check fails, such as a missing team, a split player, win
  totals that don't add up or a team example that's no longer true. Find out why
  before changing a check: some are tied to published numbers on purpose.
- `spoe_gap_test.py` runs the Model B notebook's setup cells by position
  (`SETUP_CELLS`). If cells are added or moved, update that list.
- The export reads some numbers from the Model B notebook's saved output, so keep
  that output when you commit the notebook.

## Where the numbers come from

| Label on the site | Source |
|---|---|
| Submitted paper | Model B results, team results and the published 12-season table |
| Updated analysis | `same_season_spoe/`, created after the paper was submitted |
| League averages | Actual 2024–25 shooting results, not model output |

Keep these labels when adding results, so the paper's numbers and later work don't
get mixed up.

Some reference text is written by hand, including the 68% accuracy from a 2019
study, the 7.05 million events and the number of inputs. Most of it is in
`src/i18n/`; input counts are also in `src/components/Paper.tsx`. Update it when
the methods change. Adding a season also means updating the season settings in the
scripts and any season named in the text.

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

Merging doesn't publish the site. To publish:

1. One time only: in the repo's **Settings > Pages**, set **Source** to **GitHub Actions**.
2. Go to **Actions > Site > Run workflow**, choose `main` and run it. On any other
   branch, it builds the site but doesn't publish it.

The site is published at https://bnamm1.github.io/nba-shot-quality/. To undo a bad
update, revert it on `main` and run the workflow again.

`index.html` asks search engines not to list the site. Remove that line when people
should be able to find it through search. It doesn't make the site private.
