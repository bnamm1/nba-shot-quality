#!/usr/bin/env python3
"""Download the source data into acb/data/ (about 34 MB, not stored in this repo).

Every source is pinned to the version behind the published results. To update,
change the versions below, rerun the analysis and review the text on the site.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen

DATA = Path(__file__).resolve().parent / "data"
COMMIT = "4bbed2e35e8fdd2cf083e8c8b280b3e5381a2c66"
SKILLCORNER = f"https://raw.githubusercontent.com/SkillCorner/opendata-basketball/{COMMIT}"
GAMES = (114086, 114099, 114169, 114234, 114243, 178442, 179612, 184439, 188630, 191313)
WIKIPEDIA = "https://en.wikipedia.org/w/index.php?action=raw&oldid="
PAGES = {"wikipedia_season_page": 1370047183, "wikipedia_table": 1357248963}

FILES = {
    "skillcorner/LICENSE": f"{SKILLCORNER}/LICENSE",
    "skillcorner/player_id_aliases.csv": f"{SKILLCORNER}/data/player_id_aliases.csv",
    "skillcorner/aggregates/acb_shotsaggregates_20252026.csv":
        f"{SKILLCORNER}/data/aggregates/acb_shotsaggregates_20252026.csv",
    **{f"skillcorner/matches/{g}/{g}_dynamic_events.json":
       f"{SKILLCORNER}/data/matches/{g}/{g}_dynamic_events.json" for g in GAMES},
    **{f"standings/{name}.wikitext": f"{WIKIPEDIA}{rev}" for name, rev in PAGES.items()},
}


def fetch(item: tuple[str, str]) -> str:
    name, url = item
    path = DATA / name
    if not path.exists():
        with urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as r:
            body = r.read()
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(body)
    return name


if __name__ == "__main__":
    with ThreadPoolExecutor(4) as pool:
        for done in pool.map(fetch, FILES.items()):
            print(done)
