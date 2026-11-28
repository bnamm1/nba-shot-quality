import type { SiteData } from '../data'
import { pct } from '../data'
import { Bars, Scatter, TableView } from './charts'
import { Card, Section, Stat } from './ui'

const TICKS = [0, 0.25, 0.5, 0.75, 1]

export function Model({ site }: { site: SiteData }) {
  const m = site.model
  const folds = m.yearToYear.map((f) => f.auc)
  return (
    <Section id="model" kicker="Question 1" title="Can public data judge a shot?"
      answer={<>Yes, up to a point. Where a shot is taken tells you most of what this model can learn. Its
        percentages are reliable on average, but nobody can call every make or miss.</>}>
      <div className="stats">
        <Stat label="Shots called correctly" value={pct(m.accuracy, 1)} />
        <Stat label="If you always guessed “miss”" value={pct(m.alwaysMiss, 1)} />
        <Stat label="Average gap between predicted and actual" value={`${(m.calibrationMae * 100).toFixed(1)} pts`} />
      </div>
      <div className="grid-2">
        <Card title="Location does most of the work" source="paper"
          sub="AUC measures how well a model ranks makes above misses: 0.50 is a coin flip and 1.00 is perfect. Bars start at 0.50.">
          <Bars from={0.5} to={0.68} ariaLabel="Model AUC as information is added"
            rows={m.ladder.map((l) => ({ label: l.name, value: l.auc, text: l.auc.toFixed(3), emphasis: l.name === 'Full model' }))} />
          <p className="note">
            Adding the shooter’s past results barely helps, and the main model leaves them out on purpose:
            it should grade the shot, not the shooter.
          </p>
          <TableView summary="See all 13 models">
            <table>
              <thead><tr><th>Model</th><th className="num">Test AUC</th></tr></thead>
              <tbody>{m.models.map((x) => <tr key={x.name}><td>{MODEL_NAMES[x.name] ?? x.name}</td><td className="num">{x.auc.toFixed(3)}</td></tr>)}</tbody>
            </table>
          </TableView>
        </Card>
        <Card title="When it says 65%, about 65% go in" source="paper"
          sub={`Predicted and actual make rates for ${m.testShots.toLocaleString()} shots the model hadn’t seen. Dots on the line are a perfect match.`}>
          <Scatter height={330} x={[0, 1]} y={[0, 1]} xTicks={TICKS} yTicks={TICKS} fx={pct} fy={pct}
            xLabel="Predicted chance" yLabel="Shots made" ariaLabel="Predicted chance against actual make rate in ten groups."
            under={(sx, sy) => <line className="reference" x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(1)} />}
            points={m.calibration.map(([a, b]) => ({
              id: String(a), x: a, y: b, tone: 'main' as const, label: '',
              value: `${pct(b, 1)} made`, lines: [`${pct(a, 1)} predicted`],
            }))} />
          <TableView summary="See the numbers">
            <table>
              <thead><tr><th className="num">Predicted</th><th className="num">Actual</th></tr></thead>
              <tbody>{m.calibration.map(([a, b]) => <tr key={a}><td className="num">{pct(a, 1)}</td><td className="num">{pct(b, 1)}</td></tr>)}</tbody>
            </table>
          </TableView>
        </Card>
      </div>
      <p className="aside">
        <strong>How does it compare with tracking data?</strong> One 2019 study that included defender distance
        reached about 68% accuracy. It used different shots, so treat that as a reference point, not a direct
        comparison. A separate version of this model, trained on one season and tested on the next, had an AUC
        of {Math.min(...folds).toFixed(3)}–{Math.max(...folds).toFixed(3)}.
      </p>
    </Section>
  )
}

const MODEL_NAMES: Record<string, string> = {
  voting_ensemble: 'Voting ensemble', xgboost: 'XGBoost', lightgbm: 'LightGBM (main model)',
  hist_gb: 'Histogram gradient boosting', gb: 'Gradient boosting', catboost: 'CatBoost',
  rf: 'Random forest', extra_trees: 'Extra trees', log_reg: 'Logistic regression',
  mlp: 'Neural network (MLP)', adaboost: 'AdaBoost', naive_bayes: 'Naive Bayes', knn: 'k-nearest neighbors',
}
