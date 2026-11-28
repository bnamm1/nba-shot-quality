import { useState } from 'react'
import type { SiteData } from '../data'
import { fullSeasons, pct, seasonLabel, signed } from '../data'
import { useText } from '../i18n'
import { Scatter, TableView } from './charts'
import { Card, Section } from './ui'

export function Winning({ site }: { site: SiteData }) {
  const all = useText()
  const t = all.winning
  const [season, setSeason] = useState(site.latestSeason)
  // The example reasons are chosen or checked in site/scripts/export_data.py.
  const { source, teamFit, examples, teams: results } = site.seasons[season]
  const [code, setCode] = useState(examples[0][0])
  const pickSeason = (next: number) => { setSeason(next); setCode(site.seasons[next].examples[0][0]) }
  const teams = results.map((x) => ({ ...x, name: all.teamName(x.code, x.name) }))
  const team = teams.find((x) => x.code === code) ?? teams[0]
  const gap = team.wins - team.expWins
  const off = teams.map((x) => x.offPps)
  const def = teams.map((x) => x.defPps)
  const lo = Math.floor((Math.min(...off, ...def) - 0.005) * 50) / 50
  const hi = Math.ceil((Math.max(...off, ...def) + 0.005) * 50) / 50
  const ticks = Array.from({ length: Math.round((hi - lo) / 0.04) + 1 }, (_, i) => lo + i * 0.04).filter((v) => v <= hi + 1e-9)
  const wins = teams.flatMap((x) => [x.expWins, x.wins])
  const winRange: [number, number] = [Math.min(10, Math.floor(Math.min(...wins) / 10) * 10), Math.max(72, Math.ceil(Math.max(...wins)) + 2)]
  const winTicks = [0, 10, 20, 30, 40, 50, 60, 70, 80].filter((v) => v >= winRange[0] && v <= winRange[1])
  const { paper_season_same_method: fairOld, new_season: fairNew } = site.newSeason.team_fit
  const points = (v: number) => t.detail.points(signed(v, 0))

  return (
    <Section id="winning" kicker={all.kicker(3)} title={all.questions[2]} 
      answer={t.answer(seasonLabel(season), pct(teamFit.r2), teamFit.mae)}>
      <div className="filters">
        <label>{all.luck.season}
          <select value={season} onChange={(e) => pickSeason(Number(e.target.value))}>
            {fullSeasons(site).map((s) => <option key={s} value={s}>{seasonLabel(s)}</option>)}
          </select>
        </label>
        <label>{t.team}
          <select value={team.code} onChange={(e) => setCode(e.target.value)}>
            {[...teams].sort((a, b) => a.name.localeCompare(b.name)).map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
          </select>
        </label>
      </div>
      <div className="examples" role="group" aria-labelledby="examples-label">
        <p id="examples-label">{t.examplesLabel}</p>
        <div className="chips">
          {examples.map(([c, why]) => (
            <button key={c} type="button" aria-pressed={c === team.code} onClick={() => setCode(c)}>
              <strong>{teams.find((x) => x.code === c)?.name}</strong>
              <span>{t.examples[why]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <Card title={t.wins.title} source={source} sub={t.wins.sub}>
          <Scatter x={winRange} y={winRange} xTicks={winTicks} yTicks={winTicks}
            xLabel={t.wins.x} yLabel={t.wins.y}
            ariaLabel={t.wins.chart} selected={team.code} onSelect={setCode}
            under={(sx, sy) => <line className="reference" x1={sx(winRange[0])} y1={sy(winRange[0])} x2={sx(winRange[1])} y2={sy(winRange[1])} />}
            points={teams.map((x) => ({
              id: x.code, x: x.expWins, y: x.wins, tone: x.code === team.code ? 'main' as const : 'neutral' as const, label: x.name,
              value: t.wins.wins(x.wins), lines: [x.name, t.wins.expected(x.expWins.toFixed(1))],
            }))} />
        </Card>
        <Card title={t.sides.title} source={source} sub={t.sides.sub}>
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

      <Card title={t.detail.title(team.name, team.expWins.toFixed(1), team.wins)} source={source}
        sub={Math.abs(gap) < 1 ? t.detail.close : t.detail.gap(Math.abs(gap).toFixed(1), gap > 0)}>
        <dl className="facts">
          <div><dt>{t.detail.scored}</dt><dd>{t.detail.most(team.offTotalRank)}<span>{t.detail.perShot(team.offPpsRank)}</span></dd></div>
          <div><dt>{t.detail.allowed}</dt><dd>{t.detail.fewest(team.defTotalRank)}<span>{t.detail.perShot(team.defPpsRank)}</span></dd></div>
          <div><dt>{t.detail.own}</dt><dd>{points(team.ownSpoe)}<span>{team.ownSpoe >= 0 ? t.detail.helped : t.detail.hurt}</span></dd></div>
          <div><dt>{t.detail.opponents}</dt><dd>{points(team.oppSpoe)}<span>{team.oppSpoe > 0 ? t.detail.hurt : t.detail.helped}</span></dd></div>
        </dl>
        <p className="note">{t.detail.note(source === 'paper')}</p>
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
      <p className="aside">
        {t.fair({
          oldSeason: seasonLabel(site.paperSeason), newSeason: seasonLabel(site.latestSeason),
          paper: pct(site.seasons[site.paperSeason].teamFit.r2), oldShare: pct(fairOld.r2), newShare: pct(fairNew.r2),
          oldMiss: fairOld.mae.toFixed(1), newMiss: fairNew.mae.toFixed(1),
        })}
      </p>
    </Section>
  )
}
