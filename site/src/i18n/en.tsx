/**
 * All of the site's English text. ko.tsx must have the same keys: `npm run build`
 * fails if one is missing. Numbers come from the data, so pass them in as
 * arguments instead of typing them here when the data has them.
 */
export const en = {
  pageTitle: 'Good Shots or Good Shooters?',
  nav: {
    skip: 'Skip to content', label: 'Sections', brand: 'Shot Quality',
    model: 'The model', luck: 'Skill or luck', winning: 'Winning', paper: 'Inside the paper', spain: 'Spain', limits: 'Limits',
  },
  loading: 'Loading results…',
  loadError: (detail: string) => `The results didn’t load. ${detail}. Try refreshing the page.`,
  footer: {
    by: (author: string) => `By ${author}. `,
    data: 'Play-by-play data:', spain: 'Spanish league data:', code: 'Code:', repo: 'project repository',
    disclaimer: 'Independent research. Not affiliated with or endorsed by the NBA, Liga ACB or SkillCorner.',
  },

  source: { paper: 'Submitted paper', updated: 'Updated analysis', league: 'League averages' },
  seeNumbers: 'See the numbers',
  chartKeys: (canSelect: boolean) =>
    `Use the arrow keys to move between points${canSelect ? ' and Enter to select one' : ''}.`,
  teamName: (_code: string, name: string) => name,
  zones: {
    rim: { name: 'At the rim', court: 'rim' },
    short: { name: 'Short two', court: 'short' },
    long2: { name: 'Long two', court: 'long' },
    corner3: { name: 'Corner three', court: 'corner' },
    above3: { name: 'Above-the-break three', court: 'above the break' },
  },
  questions: [
    'Can public data judge a shot?',
    'Is beating expectations skill or luck?',
    'How much does shot quality explain winning?',
  ],
  questionsLabel: 'The three questions',
  kicker: (n: number) => `Question ${n}`,

  overview: {
    title: 'Good shots, or good shooters?',
    lede: (shots: number) =>
      `When an NBA team scores, two things are at work: the shots it creates and the players who take them. This project uses free, public data from ${(shots / 1e6).toFixed(2)} million shots to tell them apart.`,
    pick: 'Draw up a shot',
    perShot: 'points per shot',
    worth: (value: number, made: string) => `${value} points × ${made} made`,
    note: (season: string) => `Actual ${season} averages. The model goes further, using details such as shot type, timing and the opponent’s past defense to estimate each shot’s chance of going in.`,
    heaves: ' Long heaves count here too.',
    heavesOut: ' Shots from 36 feet or more in the last 3 seconds of a period are left out, because many misses are now recorded for the team instead of the player.',
  },

  model: {
    answer: 'Yes, up to a point. Where a shot is taken tells you most of what this model can learn. Its percentages are reliable on average, but nobody can call every make or miss.',
    correct: 'Shots called correctly',
    alwaysMiss: 'If you always guessed “miss”',
    calibration: 'Average gap between predicted and actual',
    pts: (v: string) => `${v} pts`,
    location: {
      title: 'Location does most of the work',
      sub: 'AUC measures how well a model ranks makes above misses: 0.50 is a coin flip and 1.00 is perfect. Bars start at 0.50.',
      chart: 'Model AUC as information is added',
      ladder: ['Shot location only', 'Location + game time', 'Full model', 'Full model + who is shooting'],
      note: 'Adding the shooter’s past results barely helps, and the main model leaves them out on purpose: it should grade the shot, not the shooter.',
      all: 'See all 13 models', model: 'Model', auc: 'Test AUC',
    },
    names: {
      voting_ensemble: 'Voting ensemble', xgboost: 'XGBoost', lightgbm: 'LightGBM (main model)',
      hist_gb: 'Histogram gradient boosting', gb: 'Gradient boosting', catboost: 'CatBoost',
      rf: 'Random forest', extra_trees: 'Extra trees', log_reg: 'Logistic regression',
      mlp: 'Neural network (MLP)', adaboost: 'AdaBoost', naive_bayes: 'Naive Bayes', knn: 'k-nearest neighbors',
    },
    chances: {
      title: 'When it says 65%, about 65% go in',
      sub: (shots: string) => `Predicted and actual make rates for ${shots} shots the model hadn’t seen. Dots on the line are a perfect match.`,
      x: 'Predicted chance', y: 'Shots made',
      chart: 'Predicted chance against actual make rate in ten groups.',
      made: (v: string) => `${v} made`, predicted: (v: string) => `${v} predicted`,
      predictedHead: 'Predicted', actualHead: 'Actual',
    },
    fresh: {
      title: 'It worked about as well on a new season',
      sub: (before: string, after: string, shots: string) => `We rebuilt the paper’s model, which learned only from ${before} shots, then tested it on ${shots} shots from ${after}. It had never seen that season, and its results were about the same.`,
      check: 'Check', shots: 'Shots tested', auc: 'AUC',
      before: (season: string) => `${season}, shots set aside`, after: (season: string) => `${season}, all new`,
    },
    tracking: (low: string, high: string) => (
      <><strong>How does it compare with tracking data?</strong> One 2019 study that included defender distance
        reached about 68% accuracy. It used different shots, so treat that as a reference point, not a direct
        comparison. A separate version of this model, trained on one season and tested on the next, had an AUC
        of {low}–{high}.</>
    ),
  },

  luck: {
    above: 'Above average', below: 'Below average', unclear: 'Can’t tell from average', unclearShort: 'Can’t tell',
    answer: (skill: string, unclear: string) =>
      `It’s both. About ${skill} of the differences between players is lasting skill. But one season usually isn’t enough to tell: ${unclear} of player-seasons can’t be told apart from average.`,
    spoe: (
      <><strong>SPOE</strong> (Shooting Performance Over Expectation) is a player’s points from shots minus the
        points an average shooter would be expected to score on the same shots. Free throws don’t count.</>
    ),
    season: 'Season', findPlayer: 'Find a player', typeName: 'Start typing a name', namesNote: '',
    caution: (season: string) => (
      <><strong>Use with caution.</strong> Before {season}, some shot labels
        seem to depend on whether the shot went in, so these results are less reliable.</>
    ),
    cautionTag: ' (caution)',
    field: {
      title: (season: string) => `Who stood out from luck in ${season}?`,
      sub: (min: number) => `Each dot is a player with at least ${min} shots. The shaded area is roughly where luck alone could put an average shooter. It narrows as shots add up. Choose a dot to see that player’s seasons.`,
      count: (label: string, n: number) => `${label} (${n})`,
      x: 'Shots taken', y: 'Points over expected per 100 shots',
      chart: (n: number) => `Shots taken against SPOE per 100 shots for ${n} players.`,
      points: (v: string) => `${v} points`,
      range: (lo: string, hi: string) => `95% range: ${lo} to ${hi}`,
      shots: (n: string) => `${n} shots`,
      note: 'Colors use each player’s own 95% range, so a few dots near the edge may not match the shaded area.',
      all: (n: number) => `See all ${n} players`,
    },
    head: { player: 'Player', shots: 'Shots', spoe: 'SPOE', range: '95% range', result: 'Result' },
    to: (lo: string, hi: string) => `${lo} to ${hi}`,
    career: {
      current: (season: string, spoe: string, shots: string, result: string) =>
        `${season}: ${spoe} points on ${shots} shots. ${result}.`,
      none: (season: string, min: number) => `No ${season} result: fewer than ${min} shots that season.`,
      y: 'SPOE per 100 shots, with 95% range',
      chart: (name: string) => `${name}: SPOE per 100 shots by season`,
      per100: (v: string) => `${v} per 100 shots`,
      total: (spoe: string, shots: string) => `${spoe} total on ${shots} shots`,
      note: (year: string) => `Labels show the year each season ended. Use caution through ’${year}.`,
      all: 'See every season',
    },
    link: {
      title: 'More shots reveal more skill',
      sub: 'This tracks how closely a player’s SPOE matches from one season to the next: 0 means no link, and 1 means a perfect link.',
      slider: (min: number) => `At least ${min} shots in both seasons`,
      sliderValue: (min: number) => `At least ${min} shots`,
      recent: (season: string) => `Only ${season} onward`,
      r: 'Year-to-year link (r)', pairs: 'Season pairs', skill: 'Lasting skill (100+ shots)',
      y: 'Year-to-year link (r), with 95% range',
      chart: 'Year-to-year link by minimum number of shots',
      nPairs: (n: string) => `${n} season pairs`,
      head: { min: 'Min. shots', pairs: 'Pairs' },
    },
    carry: {
      title: (season: string) => `Did it carry over to ${season}?`,
      sub: (before: string, after: string, min: number, r: string, range: string) =>
        `Often, yes. Among players with at least ${min} shots in both ${before} and ${after}, the link between seasons was r = ${r} (95% range: ${range}). Each column is a group of players based on their ${before} result. The rows show what happened next.`,
      result: (season: string) => `${season} result`, players: 'Players in this group', returned: (season: string) => `Back in ${season}`,
      positive: 'SPOE above 0',
      note: (season: string, min: number) => `“Back” means at least ${min} shots in ${season}, and the last three rows count only those players. Players who shot poorly and played less may be missing, so this can’t show what would have happened for everyone. Some of the link may also come from shot difficulty the model can’t see.`,
    },
  },

  winning: {
    answer: (season: string, share: string, miss: number) =>
      `In ${season}, expected wins based on both teams’ shots accounted for about ${share} of the differences in teams’ win totals. The estimate missed by ${miss} wins on average, so it isn’t a prediction.`,
    fair: (v: { oldSeason: string; newSeason: string; paper: string; oldShare: string; newShare: string; oldMiss: string; newMiss: string }) => (
      <><strong>Can you compare the two seasons?</strong> Only with the same method. The paper’s {v.paper} for {v.oldSeason} comes
        from a model that had already seen most of the shots it scored. When every shot is scored by a model that hasn’t seen it,
        expected wins explain about {v.oldShare} of the differences in {v.oldSeason} (off by {v.oldMiss} wins on average) and {v.newShare} in {v.newSeason} (off
        by {v.newMiss}). With only 30 teams each season, that difference could be chance, so it doesn’t show that the model improved.</>
    ),
    team: 'Team', examplesLabel: 'Examples to try',
    examples: {
      gap: 'Biggest gap', over: 'Most wins above expected', under: 'Most wins below expected',
      shooting: 'Best shooting vs. expected', defense: 'Fewest expected points allowed',
      defenseDriven: 'Defense-driven', close: 'Close match', closest: 'Closest match',
    },
    wins: {
      title: 'Expected wins vs. actual wins',
      sub: 'Teams above the line won more than their shots and their opponents’ shots suggested. Choose a dot to select a team.',
      x: 'Expected wins from shot quality', y: 'Actual wins',
      chart: 'Expected wins against actual wins for 30 teams.',
      wins: (n: number) => `${n} wins`, expected: (v: string) => `${v} expected`,
    },
    sides: {
      title: 'Offense and defense, separated',
      sub: 'Expected points per shot. Teams farther right take better shots. Teams lower down allow worse ones, which is good defense.',
      x: 'Own shots: expected points per shot', y: 'Opponents’ shots: expected points per shot',
      chart: 'Expected points per shot, created against allowed, for 30 teams.',
      created: (v: string, rank: string) => `Created: ${v} (${rank})`,
      allowed: (v: string, rank: string) => `Allowed: ${v} (${rank})`,
    },
    rank: (n: number) => ordinal(n),
    detail: {
      title: (team: string, expected: string, actual: number) => `${team}: ${expected} expected wins, ${actual} actual`,
      close: 'Expected and actual wins were within one win.',
      gap: (v: string, more: boolean) => `Won ${v} ${more ? 'more' : 'fewer'} than expected.`,
      scored: 'Expected points scored', allowed: 'Expected points allowed',
      most: (n: number) => (n === 1 ? 'Most' : `${ordinal(n)} most`),
      fewest: (n: number) => (n === 1 ? 'Fewest' : `${ordinal(n)} fewest`),
      perShot: (n: number) => `${ordinal(n)} per shot`,
      own: 'Its shooting vs. expected', opponents: 'Opponents’ shooting vs. expected',
      points: (v: string) => `${v} points`,
      helped: 'helped the team', hurt: 'hurt the team',
      note: (paper: boolean) =>
        `Season totals also depend on how many shots each side takes. A gap in wins isn’t just “shooting luck”: it can also reflect opponents’ shooting, free throws (not in this model) and when points were scored. ${paper
          ? 'All team numbers come from the paper’s main model.'
          : 'These numbers are new and not in the paper. They use the same inputs and formula, but each shot is scored by a model that hasn’t seen it. Some long end-of-period shots are left out.'}`,
      all: 'See all 30 teams',
    },
    head: {
      expected: 'Expected wins', actual: 'Actual', fg: 'Field-goal-only wins',
      created: 'Created / shot', allowed: 'Allowed / shot', own: 'Own SPOE', opp: 'Opp. SPOE',
    },
  },

  spain: {
    kicker: 'Beyond the NBA', title: 'Does it work in Spain?',
    answer: (games: number) =>
      `Mostly, from what we can see so far. A model that learned only from NBA shots ranked shots in Spain’s top league, Liga ACB, a little less well, and skill and luck mix in a similar way. It’s a first look: only ${games} games have data on individual shots.`,
    model: {
      title: 'An NBA model, tested on Spanish shots',
      sub: (season: string) => `The model learned only from ${season} NBA shots. We then tested it on NBA games it hadn’t seen and on Spanish shots. It’s simpler than the paper’s model: it knows only where each shot was taken and what type it was.`,
      nba: 'NBA, new games', spain: 'Spain', predicted: 'Predicted to go in', actual: 'Went in',
      note: (games: number, lo: string, hi: string) => `With only ${games} Spanish games, the AUC is uncertain (95% range: ${lo} to ${hi}).`,
    },
    luck: {
      title: 'Skill and luck look similar',
      sub: 'How much of the difference between players’ SPOE looks like skill instead of luck, with 95% ranges.',
      spain: 'Spain', matched: 'NBA, matched', full: 'NBA, all shots',
      y: 'Share that looks like skill', chart: 'Share of player differences that looks like skill, in Spain and the NBA.',
      players: (n: number, shots: number) => `${n} players, typically ${shots} shots each`,
      note: 'Players in Spain take fewer shots in a season, which leaves more room for luck. “NBA, matched” cuts NBA players down to similar numbers of shots, so it’s the fairer comparison. These estimates come from one season and use only five shot zones, so they don’t match the NBA results above. Some of what looks like skill may be shot difficulty that the zones miss.',
      group: 'Group', playersHead: 'Players',
    },
    teams: {
      heading: 'Making shots set teams apart',
      intro: 'Both charts use the same scale: points per 100 shots, compared with the league average. Teams got shots of similar value, but some made far more of them. Choose a dot to find that team in both charts.',
      created: {
        title: 'The shots teams created',
        sub: (r: string, lo: string, hi: string) => `No clear link to wins (r = ${r}, 95% range: ${lo} to ${hi}).`,
        x: 'Expected points per 100 shots vs. average', chart: 'Value of shots created against wins for 18 teams.',
        head: 'Created / 100 shots',
      },
      made: {
        title: 'How well they made them',
        sub: (r: string, lo: string, hi: string) => `Teams that beat expectations tended to win more (r = ${r}, 95% range: ${lo} to ${hi}).`,
        x: 'Points over expected per 100 shots', chart: 'Points over expected against wins for 18 teams.',
        head: 'Over expected / 100 shots',
      },
      wins: (n: number) => `${n} wins`, per100: (v: string) => `${v} points per 100 shots`,
      all: 'See all 18 teams',
    },
    cannot: (
      <><strong>What’s missing?</strong> The season data covers offense only, so we can’t estimate expected wins as we
        did for the NBA. Shots are valued by zone alone, so a team that gets more open shots doesn’t get credit for
        creating them. And with one season, we can’t check whether players’ results carry over.</>
    ),
    credit: (
      <>Shot data: <a href="https://github.com/SkillCorner/opendata-basketball">SkillCorner Open Data</a>, 2025–26.
        Season totals cover 293 of 327 games. Wins: <a href="https://en.wikipedia.org/wiki/2025%E2%80%9326_ACB_season">Wikipedia</a> (CC BY-SA),
        regular season.</>
    ),
    teamName: (_code: string, name: string) => name,
  },

  paper: {
    kicker: 'Inside the paper', title: 'What we did, and what we checked',
    answer: 'The paper used two ways to measure SPOE. Afterward, we added a third to find out why they disagreed. Some players’ numbers change, but the main findings about skill and luck hold up.',
    stepsTitle: 'How the paper works',
    steps: [
      ['Collect', 'Started with 7.05 million public play-by-play events, then kept 2.51 million shots from 12 seasons.'],
      ['Fill in the gaps', 'Public data has no shot clock or defender distance, so we estimated the shot clock and how contested each shot was.'],
      ['Predict', 'Tested 12 types of models and one combined model on 2024–25 shots, then chose LightGBM. The main model doesn’t know who is shooting.'],
      ['Compare', 'Turned each chance into expected points, then subtracted them from actual points to get SPOE.'],
      ['Connect to wins', 'Used expected points scored and allowed to estimate each team’s wins.'],
    ],
    waysTitle: 'Three ways to measure SPOE',
    waysIntro: 'All three count the same points scored. What changes is how many points they expect from an average shooter.',
    usedFor: 'Used for:', watchOut: 'Watch out for:',
    learns: 'Learns from', scores: 'Scores', inputs: 'Inputs',
    methods: {
      paper: {
        short: 'Paper', title: 'Paper: player and team results', tag: 'In the paper',
        what: 'Compares each shot with other 2024–25 shots.',
        learns: '80% of 2024–25 shots', scores: 'Every 2024–25 shot',
        use: 'The paper used it for its player leaders, team results and expected wins.',
        limit: 'Most of the shots it scores are ones it learned from. Our test found that this matters little.',
      },
      twelve: {
        short: '12-season', title: 'Paper: 12-season table', tag: 'In the paper',
        what: 'Compares each season with the other 11.',
        learns: 'The other 11 seasons', scores: 'Only the season it left out',
        use: 'The paper used it to study skill and luck, including how SPOE carries over from year to year.',
        limit: 'Shot labels changed over time, so “average” doesn’t mean the same thing in every season.',
      },
      spoe: {
        short: 'Same-season', title: 'Same season, unseen shots', tag: 'New check, not in the paper',
        what: 'Compares each shot with others from the same season, using a model that hasn’t seen that shot.',
        learns: '80% of that season, five times', scores: 'The 20% left out each time',
        use: 'We added it after submission to check the other two. The player charts above use it.',
        limit: 'It can’t fix early-season labels that seem to depend on whether the shot went in.',
      },
    },
    compare: {
      find: (season: string) => `Find a ${season} player`, placeholder: 'Try Curry',
      title: (season: string) => `All three results, side by side (${season})`,
      sub: 'SPOE is in total points for the season. Choose a column heading to sort. The chart shows the first 10 players in the table.',
      chart: 'SPOE from all three methods for the players in the table below.',
      table: 'SPOE from all three methods',
      none: (query: string) => `No players match “${query}.”`,
      missing: 'Not comparable', missingShort: 'not comparable',
      less: 'Show only 10', more: (n: number) => `Show all ${n} players`,
      note: (matched: number, total: number) =>
        `All three methods can be compared for ${matched} of ${total} players. A dash means an older table is missing some or all of that player’s shots because the name was spelled more than one way. If no shots were missing, we added the player’s rows together.`,
    },
    whyTitle: 'Why don’t the numbers match?',
    shai: (gap: string) => (
      <>Watch Shai Gilgeous-Alexander. The 12-season result is <strong>{gap} points lower</strong> than
        the same-season one. A big reason: older seasons expect today’s pull-ups and step-backs to go in too often.</>
    ),
    gap: {
      title: 'Mostly, it’s which seasons the model learns from',
      sub: (n: number) => `Average change in a player’s 2024–25 SPOE at each step from the paper’s method to the 12-season method (${n} players).`,
      chart: 'Average SPOE change at each step',
      overlap: 'Score only unseen shots', inputs: 'Use 33 inputs, not 70', seasons: 'Learn from the other 11 seasons',
      pts: (v: string) => `${v} pts`,
      note: (overlap: string, seasons: string) =>
        `Scoring only unseen shots changes a player’s SPOE by about ${overlap} points. Learning from other seasons changes it by about ${seasons}. We made the changes in this order, and a different order could shift the amounts. The middle step also includes tiny rounding differences in the model settings.`,
    },
    labels: {
      title: '“Pull-up” didn’t always mean the same thing',
      sub: (first: string, last: string) => `From ${first} to ${last}, the share of shots labeled “Pullup Jump shot” rose and the share that went in fell.`,
      share: 'Share of all shots', shareChart: 'Pull-up share of all shots by season',
      made: 'Pull-ups made', madeChart: 'Percentage of pull-ups made by season',
      note: 'The data suggests labeling changed, though real changes in how teams play may also matter. A model trained on older seasons expects today’s pull-ups to go in too often. That lowers SPOE for players who take a lot of them.',
      head: { season: 'Season', share: 'Share of shots', made: 'Made' },
    },
    holds: {
      title: 'Do the main findings hold up?',
      sub: 'Yes. Using only the more reliable seasons, the estimates of lasting skill and the year-to-year link are a little lower, and slightly more results can’t be told apart from average.',
      table: 'Main findings compared', finding: 'Finding', allSeasons: 'All seasons',
      onward: (season: string) => `${season} onward`,
      skill: 'Lasting skill', link: 'Year-to-year link, 200+ shots (r)',
      unclear: 'Can’t tell from average', count: 'Player-seasons',
    },
  },

  limits: {
    kicker: 'Limits', title: 'What this can’t tell you',
    items: [
      ['Where defenders were.', 'Public data doesn’t include it for every season, so the model estimates how contested each shot was. Some of what looks like skill may be shot difficulty the model can’t see.'],
      ['The exact shot clock.', 'It’s estimated from play-by-play data. It doesn’t account for the delay before the ball is inbounded, so very early shots are undercounted.'],
      ['Free throws.', 'They aren’t included, so the results miss some of the value of drawing fouls.'],
      ['Why something happened.', 'Injuries, fatigue and lineups aren’t included. These patterns don’t prove what caused a result.'],
      ['All of the uncertainty.', 'The 95% ranges assume each shot is independent and the model’s estimates are right, so the true uncertainty may be larger.'],
    ],
  },
}

export type Messages = typeof en

function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return n + (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
}
