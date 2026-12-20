import { useState } from 'react'
import type { AcbData, AcbTeam } from '../data'
import { pct, seasonLabel, signed } from '../data'
import { useText } from '../i18n'
import { RangeChart, Scatter, TableView } from './charts'
import { Card, Section } from './ui'

/** Both team charts share these, so their spreads can be compared by eye. */
const X: [number, number] = [-8, 14]
const X_TICKS = [-5, 0, 5, 10]
const WIN_TICKS = [0, 10, 20, 30]
const minus = (v: number) => v.toFixed(2).replace('-', '−')

export function Spain({ acb }: { acb: AcbData }) {
  const all = useText()
  const t = all.spain
  const [code, setCode] = useState('BAR')
  const { nba, acb: spain, acbRange } = acb.model
  const season = seasonLabel(acb.season)
  const teams = acb.teams.map((x) => ({ ...x, name: t.teamName(x.code, x.name) }))
  const checks: [string, string, string][] = [
    [all.model.fresh.shots, nba.shots.toLocaleString(), spain.shots.toLocaleString()],
    [all.model.fresh.auc, nba.auc.toFixed(3), spain.auc.toFixed(3)],
    [t.model.predicted, pct(nba.predicted, 1), pct(spain.predicted, 1)],
    [t.model.actual, pct(nba.actual, 1), pct(spain.actual, 1)],
  ]
  const groups = [
    ['acb', t.luck.spain, 'main'], ['nbaMatched', t.luck.matched, 'neutral'], ['nbaAll', t.luck.full, 'neutral'],
  ] as const

  const teamChart = (key: 'created' | 'made') => {
    const { r, ci } = acb.link[key]
    const text = t.teams[key]
    return (
      <Card title={text.title} source="updated" sub={text.sub(minus(r), minus(ci[0]), minus(ci[1]))}>
        <Scatter height={340} x={X} y={[0, 30]} xTicks={X_TICKS} yTicks={WIN_TICKS} fx={(v) => signed(v, 0)}
          xLabel={text.x} yLabel={all.winning.wins.y} ariaLabel={text.chart} selected={code} onSelect={setCode}
          under={(sx, sy) => <line className="reference" x1={sx(0)} x2={sx(0)} y1={sy(0)} y2={sy(30)} />}
          points={teams.map((x: AcbTeam) => ({
            id: x.code, x: x[key], y: x.wins, tone: x.code === code ? 'main' as const : 'neutral' as const, label: x.name,
            value: x.name, lines: [t.teams.wins(x.wins), t.teams.per100(signed(x[key]))],
          }))} />
      </Card>
    )
  }

  return (
    <Section id="spain" kicker={t.kicker} title={t.title} answer={t.answer(acb.games)}>
      <div className="grid-2">
        <Card title={t.model.title} source="updated" sub={t.model.sub(season)}>
          <div className="table-scroll fit" tabIndex={0} role="region" aria-label={t.model.title}>
            <table>
              <thead><tr><th>{all.model.fresh.check}</th><th className="num">{t.model.nba}</th><th className="num">{t.model.spain}</th></tr></thead>
              <tbody>{checks.map(([name, a, b]) => <tr key={name}><td>{name}</td><td className="num">{a}</td><td className="num">{b}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="note">{t.model.note(acb.games, acbRange[0].toFixed(3), acbRange[1].toFixed(3))}</p>
        </Card>
        <Card title={t.luck.title} source="updated" sub={t.luck.sub}>
          <RangeChart height={250} y={[0, 0.8]} yTicks={[0, 0.2, 0.4, 0.6, 0.8]} fy={pct}
            yLabel={t.luck.y} ariaLabel={t.luck.chart}
            points={groups.map(([key, label, tone]) => {
              const g = acb.luck[key]
              return {
                key, label, tone, y: g.share, lo: g.lo, hi: g.hi, emphasis: key === 'acb', value: pct(g.share),
                lines: [all.luck.field.range(pct(g.lo), pct(g.hi)), t.luck.players(g.players, Math.round(g.medianShots))],
              }
            })} />
          <p className="note">{t.luck.note}</p>
          <TableView summary={all.seeNumbers}>
            <table>
              <thead><tr><th>{t.luck.group}</th><th className="num">{t.luck.playersHead}</th><th className="num">{t.luck.y}</th><th className="num">{all.luck.head.range}</th></tr></thead>
              <tbody>{groups.map(([key, label]) => {
                const g = acb.luck[key]
                return <tr key={key}><td>{label}</td><td className="num">{g.players}</td><td className="num">{pct(g.share)}</td><td className="num">{all.luck.to(pct(g.lo), pct(g.hi))}</td></tr>
              })}</tbody>
            </table>
          </TableView>
        </Card>
      </div>
      <h3 className="block-title">{t.teams.heading}</h3>
      <p className="intro">{t.teams.intro}</p>
      <div className="grid-2">
        {teamChart('created')}
        {teamChart('made')}
      </div>
      <TableView summary={t.teams.all}>
        <table>
          <thead><tr><th>{all.winning.team}</th><th className="num">{all.winning.wins.y}</th><th className="num">{t.teams.created.head}</th><th className="num">{t.teams.made.head}</th></tr></thead>
          <tbody>{teams.map((x) => (
            <tr key={x.code}><td>{x.name}</td><td className="num">{x.wins}</td><td className="num">{signed(x.created)}</td><td className="num">{signed(x.made)}</td></tr>
          ))}</tbody>
        </table>
      </TableView>
      <p className="aside spaced">{t.cannot}</p>
      <p className="note">{t.credit}</p>
    </Section>
  )
}
