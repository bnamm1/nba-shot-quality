import { useState } from 'react'
import type { SiteData } from '../data'
import { ordinal, pct, signed } from '../data'
import { Scatter, TableView } from './charts'
import { Card, Section } from './ui'

// Each reason is checked against the data in site/scripts/export_data.py.
const EXAMPLES: [string, string][] = [
  ['TOR', 'Biggest gap'],
  ['ORL', 'Defense-driven'],
  ['PHX', 'Best shooting vs. expected'],
  ['LAL', 'Most wins above expected'],
  ['OKC', 'Close match'],
]

const WINS = [10, 20, 30, 40, 50, 60, 70]
const place = (rank: number, word: string) => (rank === 1 ? word[0].toUpperCase() + word.slice(1) : `${ordinal(rank)} ${word}`)
const points = (v: number) => `${signed(v, 0)} points`

export function Winning({ site }: { site: SiteData }) {
  const [code, setCode] = useState('TOR')
  const { teams, teamFit } = site
  const t = teams.find((x) => x.code === code) ?? teams[0]
  const gap = t.wins - t.expWins
  const off = teams.map((x) => x.offPps)
  const def = teams.map((x) => x.defPps)
  const lo = Math.floor((Math.min(...off, ...def) - 0.005) * 50) / 50
  const hi = Math.ceil((Math.max(...off, ...def) + 0.005) * 50) / 50
  const ticks = Array.from({ length: Math.round((hi - lo) / 0.04) + 1 }, (_, i) => lo + i * 0.04).filter((v) => v <= hi + 1e-9)

  return (
    <Section id="winning" kicker="Question 3" title="How much does shot quality explain winning?"
      answer={<>In 2024–25, expected wins based on both teams’ shots accounted for about {pct(teamFit.r2)} of the
        differences in teams’ win totals. The estimate missed by {teamFit.mae} wins on average, so it isn’t a prediction.</>}>
      <div className="filters">
        <label>Team
          <select value={t.code} onChange={(e) => setCode(e.target.value)}>
            {[...teams].sort((a, b) => a.name.localeCompare(b.name)).map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
          </select>
        </label>
      </div>
      <div className="examples" role="group" aria-labelledby="examples-label">
        <p id="examples-label">Examples to try</p>
        <div className="chips">
          {EXAMPLES.map(([c, why]) => (
            <button key={c} type="button" aria-pressed={c === t.code} onClick={() => setCode(c)}>
              <strong>{teams.find((x) => x.code === c)?.name}</strong>
              <span>{why}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <Card title="Expected wins vs. actual wins" source="paper"
          sub="Teams above the line won more than their shots and their opponents’ shots suggested. Choose a dot to select a team.">
          <Scatter x={[10, 72]} y={[10, 72]} xTicks={WINS} yTicks={WINS}
            xLabel="Expected wins from shot quality" yLabel="Actual wins"
            ariaLabel="Expected wins against actual wins for 30 teams." selected={t.code} onSelect={setCode}
            under={(sx, sy) => <line className="reference" x1={sx(10)} y1={sy(10)} x2={sx(72)} y2={sy(72)} />}
            points={teams.map((x) => ({
              id: x.code, x: x.expWins, y: x.wins, tone: x.code === t.code ? 'main' as const : 'neutral' as const, label: x.name,
              value: `${x.wins} wins`, lines: [x.name, `${x.expWins.toFixed(1)} expected`],
            }))} />
        </Card>
        <Card title="Offense and defense, separated" source="paper"
          sub="Expected points per shot. Teams farther right take better shots. Teams lower down allow worse ones, which is good defense.">
          <Scatter x={[lo, hi]} y={[lo, hi]} xTicks={ticks} yTicks={ticks}
            fx={(v) => v.toFixed(2)} fy={(v) => v.toFixed(2)}
            xLabel="Own shots: expected points per shot" yLabel="Opponents’ shots: expected points per shot"
            ariaLabel="Expected points per shot, created against allowed, for 30 teams." selected={t.code} onSelect={setCode}
            points={teams.map((x) => ({
              id: x.code, x: x.offPps, y: x.defPps, tone: x.code === t.code ? 'main' as const : 'neutral' as const, label: x.name,
              value: x.name, lines: [`Created: ${x.offPps.toFixed(3)} (${ordinal(x.offPpsRank)})`, `Allowed: ${x.defPps.toFixed(3)} (${ordinal(x.defPpsRank)})`],
            }))} />
        </Card>
      </div>

      <Card title={`${t.name}: ${t.expWins.toFixed(1)} expected wins, ${t.wins} actual`} source="paper"
        sub={Math.abs(gap) < 1 ? 'Expected and actual wins were within one win.'
          : `Won ${Math.abs(gap).toFixed(1)} ${gap > 0 ? 'more' : 'fewer'} than expected.`}>
        <dl className="facts">
          <div><dt>Expected points scored</dt><dd>{place(t.offTotalRank, 'most')}<span>{ordinal(t.offPpsRank)} per shot</span></dd></div>
          <div><dt>Expected points allowed</dt><dd>{place(t.defTotalRank, 'fewest')}<span>{ordinal(t.defPpsRank)} per shot</span></dd></div>
          <div><dt>Its shooting vs. expected</dt><dd>{points(t.ownSpoe)}<span>{t.ownSpoe >= 0 ? 'helped' : 'hurt'} the team</span></dd></div>
          <div><dt>Opponents’ shooting vs. expected</dt><dd>{points(t.oppSpoe)}<span>{t.oppSpoe > 0 ? 'hurt' : 'helped'} the team</span></dd></div>
        </dl>
        <p className="note">
          Season totals also depend on how many shots each side takes. A gap in wins isn’t just “shooting luck”:
          it can also reflect opponents’ shooting, free throws (not in this model) and when points were scored.
          All team numbers come from the paper’s main model.
        </p>
        <TableView summary="See all 30 teams">
          <table>
            <thead><tr><th>Team</th><th className="num">Expected wins</th><th className="num">Actual</th><th className="num">Field-goal-only wins</th>
              <th className="num">Created / shot</th><th className="num">Allowed / shot</th><th className="num">Own SPOE</th><th className="num">Opp. SPOE</th></tr></thead>
            <tbody>{teams.map((x) => (
              <tr key={x.code}><td>{x.name}</td><td className="num">{x.expWins.toFixed(1)}</td><td className="num">{x.wins}</td><td className="num">{x.fgWins.toFixed(1)}</td>
                <td className="num">{x.offPps.toFixed(3)}</td><td className="num">{x.defPps.toFixed(3)}</td>
                <td className="num">{signed(x.ownSpoe, 0)}</td><td className="num">{signed(x.oppSpoe, 0)}</td></tr>
            ))}</tbody>
          </table>
        </TableView>
      </Card>
    </Section>
  )
}
