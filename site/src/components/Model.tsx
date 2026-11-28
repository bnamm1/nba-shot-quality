import type { SiteData } from '../data'
import { pct, seasonLabel } from '../data'
import { useText } from '../i18n'
import { Bars, Scatter, TableView } from './charts'
import { Card, Section, Stat } from './ui'

const TICKS = [0, 0.25, 0.5, 0.75, 1]

export function Model({ site }: { site: SiteData }) {
  const all = useText()
  const t = all.model
  const names: Record<string, string> = t.names
  const m = site.model
  const folds = m.yearToYear.map((f) => f.auc)
  const { paper_held_out: before, new_season: after } = site.newSeason.model
  const [oldSeason, newSeason] = [seasonLabel(site.paperSeason), seasonLabel(site.latestSeason)]
  const checks: [string, string, string][] = [
    [t.fresh.shots, before.n_shots.toLocaleString(), after.n_shots.toLocaleString()],
    [t.fresh.auc, before.auc.toFixed(3), after.auc.toFixed(3)],
    [t.correct, pct(before.accuracy, 1), pct(after.accuracy, 1)],
    [t.alwaysMiss, pct(before.always_miss, 1), pct(after.always_miss, 1)],
    [t.calibration, t.pts((before.calibration_mae * 100).toFixed(1)), t.pts((after.calibration_mae * 100).toFixed(1))],
  ]
  return (
    <Section id="model" kicker={all.kicker(1)} title={all.questions[0]} answer={t.answer}>
      <div className="stats">
        <Stat label={t.correct} value={pct(m.accuracy, 1)} />
        <Stat label={t.alwaysMiss} value={pct(m.alwaysMiss, 1)} />
        <Stat label={t.calibration} value={t.pts((m.calibrationMae * 100).toFixed(1))} />
      </div>
      <div className="grid-2">
        <Card title={t.location.title} source="paper" sub={t.location.sub}>
          <Bars from={0.5} to={0.68} ariaLabel={t.location.chart}
            rows={m.ladder.map((l, i) => ({
              label: t.location.ladder[i] ?? l.name, value: l.auc, text: l.auc.toFixed(3), emphasis: l.name === 'Full model',
            }))} />
          <p className="note">{t.location.note}</p>
          <TableView summary={t.location.all}>
            <table>
              <thead><tr><th>{t.location.model}</th><th className="num">{t.location.auc}</th></tr></thead>
              <tbody>{m.models.map((x) => <tr key={x.name}><td>{names[x.name] ?? x.name}</td><td className="num">{x.auc.toFixed(3)}</td></tr>)}</tbody>
            </table>
          </TableView>
        </Card>
        <Card title={t.chances.title} source="paper" sub={t.chances.sub(m.testShots.toLocaleString())}>
          <Scatter height={330} x={[0, 1]} y={[0, 1]} xTicks={TICKS} yTicks={TICKS} fx={pct} fy={pct}
            xLabel={t.chances.x} yLabel={t.chances.y} ariaLabel={t.chances.chart}
            under={(sx, sy) => <line className="reference" x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(1)} />}
            points={m.calibration.map(([a, b]) => ({
              id: String(a), x: a, y: b, tone: 'main' as const, label: '',
              value: t.chances.made(pct(b, 1)), lines: [t.chances.predicted(pct(a, 1))],
            }))} />
          <TableView summary={all.seeNumbers}>
            <table>
              <thead><tr><th className="num">{t.chances.predictedHead}</th><th className="num">{t.chances.actualHead}</th></tr></thead>
              <tbody>{m.calibration.map(([a, b]) => <tr key={a}><td className="num">{pct(a, 1)}</td><td className="num">{pct(b, 1)}</td></tr>)}</tbody>
            </table>
          </TableView>
        </Card>
      </div>
      <Card title={t.fresh.title} source="updated" sub={t.fresh.sub(oldSeason, newSeason, after.n_shots.toLocaleString())}>
        <div className="table-scroll fit" tabIndex={0} role="region" aria-label={t.fresh.title}>
          <table>
            <thead><tr><th>{t.fresh.check}</th><th className="num">{t.fresh.before(oldSeason)}</th><th className="num">{t.fresh.after(newSeason)}</th></tr></thead>
            <tbody>{checks.map(([name, a, b]) => <tr key={name}><td>{name}</td><td className="num">{a}</td><td className="num">{b}</td></tr>)}</tbody>
          </table>
        </div>
      </Card>
      <p className="aside">{t.tracking(Math.min(...folds).toFixed(3), Math.max(...folds).toFixed(3))}</p>
    </Section>
  )
}
