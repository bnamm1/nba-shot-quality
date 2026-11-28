import { useState } from 'react'
import type { SiteData } from '../data'
import { pct, signed } from '../data'
import { useText } from '../i18n'
import { Scatter, TableView } from './charts'
import { Card, Section } from './ui'

// Each example's reason is checked against the data in site/scripts/export_data.py.
const EXAMPLES = ['TOR', 'ORL', 'PHX', 'LAL', 'OKC'] as const

const WINS = [10, 20, 30, 40, 50, 60, 70]

export function Winning({ site }: { site: SiteData }) {
  const all = useText()
  const t = all.winning
  const [code, setCode] = useState('TOR')
  const { teamFit } = site
  const teams = site.teams.map((x) => ({ ...x, name: all.teamName(x.code, x.name) }))
  const team = teams.find((x) => x.code === code) ?? teams[0]
  const gap = team.wins - team.expWins
  const off = teams.map((x) => x.offPps)
  const def = teams.map((x) => x.defPps)
  const lo = Math.floor((Math.min(...off, ...def) - 0.005) * 50) / 50
  const hi = Math.ceil((Math.max(...off, ...def) + 0.005) * 50) / 50
  const ticks = Array.from({ length: Math.round((hi - lo) / 0.04) + 1 }, (_, i) => lo + i * 0.04).filter((v) => v <= hi + 1e-9)
  const points = (v: number) => t.detail.points(signed(v, 0))

  return (
    <Section id="winning" kicker={all.kicker(3)} title={all.questions[2]} answer={t.answer(pct(teamFit.r2), teamFit.mae)}>
      <div className="filters">
        <label>{t.team}
          <select value={team.code} onChange={(e) => setCode(e.target.value)}>
            {[...teams].sort((a, b) => a.name.localeCompare(b.name)).map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
          </select>
        </label>
      </div>
      <div className="examples" role="group" aria-labelledby="examples-label">
        <p id="examples-label">{t.examplesLabel}</p>
        <div className="chips">
          {EXAMPLES.map((c) => (
            <button key={c} type="button" aria-pressed={c === team.code} onClick={() => setCode(c)}>
              <strong>{teams.find((x) => x.code === c)?.name}</strong>
              <span>{t.examples[c]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <Card title={t.wins.title} source="paper" sub={t.wins.sub}>
          <Scatter x={[10, 72]} y={[10, 72]} xTicks={WINS} yTicks={WINS}
            xLabel={t.wins.x} yLabel={t.wins.y}
            ariaLabel={t.wins.chart} selected={team.code} onSelect={setCode}
            under={(sx, sy) => <line className="reference" x1={sx(10)} y1={sy(10)} x2={sx(72)} y2={sy(72)} />}
            points={teams.map((x) => ({
              id: x.code, x: x.expWins, y: x.wins, tone: x.code === team.code ? 'main' as const : 'neutral' as const, label: x.name,
              value: t.wins.wins(x.wins), lines: [x.name, t.wins.expected(x.expWins.toFixed(1))],
            }))} />
        </Card>
        <Card title={t.sides.title} source="paper" sub={t.sides.sub}>
          <Scatter x={[lo, hi]} y={[lo, hi]} xTicks={ticks} yTicks={ticks}
            fx={(v) => v.toFixed(2)} fy={(v) => v.toFixed(2)}
            xLabel={t.sides.x} yLabel={t.sides.y}
            ariaLabel={t.sides.chart} selected={team.code} onSelect={setCode}
            points={teams.map((x) => ({
              id: x.code, x: x.offPps, y: x.defPps, tone: x.code === team.code ? 'main' as const : 'neutral' as const, label: x.name,
              value: x.name,
              lines: [t.sides.created(x.offPps.toFixed(3), t.rank(x.offPpsRank)), t.sides.allowed(x.defPps.toFixed(3), t.rank(x.defPpsRank))],
            }))} />
        </Card>
      </div>

      <Card title={t.detail.title(team.name, team.expWins.toFixed(1), team.wins)} source="paper"
        sub={Math.abs(gap) < 1 ? t.detail.close : t.detail.gap(Math.abs(gap).toFixed(1), gap > 0)}>
        <dl className="facts">
          <div><dt>{t.detail.scored}</dt><dd>{t.detail.most(team.offTotalRank)}<span>{t.detail.perShot(team.offPpsRank)}</span></dd></div>
          <div><dt>{t.detail.allowed}</dt><dd>{t.detail.fewest(team.defTotalRank)}<span>{t.detail.perShot(team.defPpsRank)}</span></dd></div>
          <div><dt>{t.detail.own}</dt><dd>{points(team.ownSpoe)}<span>{team.ownSpoe >= 0 ? t.detail.helped : t.detail.hurt}</span></dd></div>
          <div><dt>{t.detail.opponents}</dt><dd>{points(team.oppSpoe)}<span>{team.oppSpoe > 0 ? t.detail.hurt : t.detail.helped}</span></dd></div>
        </dl>
        <p className="note">{t.detail.note}</p>
        <TableView summary={t.detail.all}>
          <table>
            <thead><tr><th>{t.team}</th><th className="num">{t.head.expected}</th><th className="num">{t.head.actual}</th><th className="num">{t.head.fg}</th>
              <th className="num">{t.head.created}</th><th className="num">{t.head.allowed}</th><th className="num">{t.head.own}</th><th className="num">{t.head.opp}</th></tr></thead>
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
