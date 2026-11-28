import { Fragment, useMemo, useState } from 'react'
import type { Dataset, PlayerSeason } from '../data'
import { pct, plain, seasonLabel, signed } from '../data'
import { Bars, LineChart, TableView, Tooltip, useWidth } from './charts'
import { Card, Legend, Section, Source } from './ui'

type Method = 'paper' | 'twelve' | 'spoe'
type SortKey = Method | 'name' | 'shots'

const METHODS: { key: Method; tone: string; short: string; title: string; tag: string; what: string; facts: [string, string][]; use: string; limit: string }[] = [
  {
    key: 'paper', tone: 'm1', short: 'Paper', title: 'Paper: player and team results', tag: 'In the paper',
    what: 'Compares each shot with other 2024–25 shots.',
    facts: [['Learns from', '80% of 2024–25 shots'], ['Scores', 'Every 2024–25 shot'], ['Inputs', '70']],
    use: 'The paper used it for its player leaders, team results and expected wins.',
    limit: 'Most of the shots it scores are ones it learned from. Our test found that this matters little.',
  },
  {
    key: 'twelve', tone: 'm2', short: '12-season', title: 'Paper: 12-season table', tag: 'In the paper',
    what: 'Compares each season with the other 11.',
    facts: [['Learns from', 'The other 11 seasons'], ['Scores', 'Only the season it left out'], ['Inputs', '33']],
    use: 'The paper used it to study skill and luck, including how SPOE carries over from year to year.',
    limit: 'Shot labels changed over time, so “average” doesn’t mean the same thing in every season.',
  },
  {
    key: 'spoe', tone: 'm3', short: 'Same-season', title: 'Same season, unseen shots', tag: 'New check, not in the paper',
    what: 'Compares each shot with others from the same season, using a model that hasn’t seen that shot.',
    facts: [['Learns from', '80% of that season, five times'], ['Scores', 'The 20% left out each time'], ['Inputs', '33']],
    use: 'We added it after submission to check the other two. The player charts above use it.',
    limit: 'It can’t fix early-season labels that seem to depend on whether the shot went in.',
  },
]

const STEPS: [string, string][] = [
  ['Collect', 'Started with 7.05 million public play-by-play events, then kept 2.51 million shots from 12 seasons.'],
  ['Fill in the gaps', 'Public data has no shot clock or defender distance, so we estimated the shot clock and how contested each shot was.'],
  ['Predict', 'Tested 12 types of models and one combined model on 2024–25 shots, then chose LightGBM. The main model doesn’t know who is shooting.'],
  ['Compare', 'Turned each chance into expected points, then subtracted them from actual points to get SPOE.'],
  ['Connect to wins', 'Used expected points scored and allowed to estimate each team’s wins.'],
]

const GAP_LABEL: Record<string, string> = {
  overlap: 'Score only unseen shots', inputs: 'Use 33 inputs, not 70', seasons: 'Learn from the other 11 seasons',
}

/** Each method has its own shape as well as its own color. */
function Mark({ tone, x, y }: { tone: string; x: number; y: number }) {
  if (tone === 'm1') return <circle className="dot m1" cx={x} cy={y} r={5.5} />
  return (
    <rect className={`dot ${tone}`} x={x - 5} y={y - 5} width={10} height={10}
      transform={tone === 'm3' ? `rotate(45 ${x} ${y})` : undefined} />
  )
}

/** One row per player. Each method has its own lane, so close results never hide each other. */
function MethodDots({ rows }: { rows: PlayerSeason[] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const rowH = 48
  const H = rows.length * rowH + 34
  const left = Math.min(168, width * 0.38)
  const right = width - 20
  const values = rows.flatMap((r) => METHODS.map((m) => r[m.key])).filter((v): v is number => v !== null)
  const step = Math.max(...values, 0) - Math.min(...values, 0) > 260 ? 100 : 50
  const lo = Math.floor(Math.min(0, ...values) / step) * step
  const hi = Math.max(Math.ceil(Math.max(0, ...values) / step) * step, lo + step)
  const sx = (v: number) => left + ((v - lo) / (hi - lo)) * (right - left)
  const ticks = Array.from({ length: (hi - lo) / step + 1 }, (_, i) => lo + i * step)
  const last = rows.length * rowH
  const lane = (m: (typeof METHODS)[number]) => (METHODS.indexOf(m) - 1) * 14
  const hot = active === null ? undefined : rows[active]
  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={H} role="group" aria-label="SPOE from all three methods for the players in the table below.">
          {ticks.map((t) => (
            <g key={t}>
              <line className={t === 0 ? 'zero' : 'grid'} x1={sx(t)} x2={sx(t)} y1={0} y2={last} />
              <text className="tick" x={sx(t)} y={last + 20} textAnchor="middle">{signed(t, 0)}</text>
            </g>
          ))}
          {rows.map((r, i) => {
            const y = i * rowH + rowH / 2
            const shown = METHODS.filter((m) => r[m.key] !== null)
            const xs = shown.map((m) => sx(r[m.key]!))
            const max = Math.floor(left / 7.2)
            return (
              <g key={r.player} tabIndex={0} role="img"
                aria-label={`${r.name}. ${shown.map((m) => `${m.short}: ${signed(r[m.key]!)}`).join(', ')}`}
                onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                <rect className={active === i ? 'hit on' : 'hit'} x={0} y={y - rowH / 2} width={width} height={rowH} />
                <text className="row-label" x={left - 12} y={y} dy="0.32em" textAnchor="end">
                  {r.name.length > max ? `${r.name.slice(0, max - 1)}…` : r.name}
                </text>
                <line className="connector" x1={Math.min(...xs)} x2={Math.max(...xs)} y1={y} y2={y} />
                {shown.map((m) => <Mark key={m.key} tone={m.tone} x={sx(r[m.key]!)} y={y + lane(m)} />)}
              </g>
            )
          })}
        </svg>
      )}
      <Tooltip width={width} tip={hot && active !== null ? {
        x: sx(Math.max(...METHODS.map((m) => hot[m.key] ?? -Infinity))), y: active * rowH + rowH / 2, value: hot.name,
        lines: METHODS.map((m) => `${m.short}: ${hot[m.key] === null ? 'not comparable' : signed(hot[m.key]!)}`),
      } : null} />
    </div>
  )
}

function Comparison({ data }: { data: Dataset }) {
  const latest = Math.max(...data.rows.map((r) => r.season))
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'paper', desc: true })
  const [all, setAll] = useState(false)

  const sorted = useMemo(() => {
    const q = plain(query)
    return data.rows
      .filter((r) => r.season === latest && plain(r.name).includes(q))
      .sort((a, b) => {
        const x = a[sort.key]
        const y = b[sort.key]
        if (x === null || y === null) return Number(x === null) - Number(y === null) // blanks last
        const order = typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y)
        return sort.desc ? -order : order
      })
  }, [data.rows, latest, query, sort])
  const shown = all ? sorted : sorted.slice(0, 10)

  const header = (key: SortKey, label: string, tone?: string) => {
    const on = sort.key === key
    return (
      <th className={key === 'name' ? '' : 'num'} aria-sort={on ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
        <button type="button" className="sort" onClick={() => setSort({ key, desc: on ? !sort.desc : key !== 'name' })}>
          {tone && <span className={`key ${tone}`} aria-hidden="true" />}{label}<span aria-hidden="true">{on ? (sort.desc ? ' ↓' : ' ↑') : ''}</span>
        </button>
      </th>
    )
  }

  return (
    <>
      <div className="filters">
        <label>Find a {seasonLabel(latest)} player
          <input type="search" value={query} placeholder="Try Curry" onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <Card title={`All three results, side by side (${seasonLabel(latest)})`}
        sub="SPOE is in total points for the season. Choose a column heading to sort. The chart shows the first 10 players in the table.">
        <Legend items={METHODS.map((m) => ({ tone: m.tone, text: m.short }))} />
        {sorted.length > 0 ? <MethodDots rows={sorted.slice(0, 10)} /> : <p role="status">No players match “{query}.”</p>}
        {sorted.length > 0 && (
          <div className={`table-scroll compare${all ? ' capped' : ''}`} tabIndex={0} role="region" aria-label="SPOE from all three methods">
            <table>
              <thead><tr>
                {header('name', 'Player')}{header('shots', 'Shots')}
                {METHODS.map((m) => <Fragment key={m.key}>{header(m.key, m.short, m.tone)}</Fragment>)}
              </tr></thead>
              <tbody>{shown.map((r) => (
                <tr key={r.player}><td>{r.name}</td><td className="num">{r.shots.toLocaleString()}</td>
                  {METHODS.map((m) => <td className="num" key={m.key}>{r[m.key] === null ? <span title="Not comparable">—</span> : signed(r[m.key]!)}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {sorted.length > 10 && (
          <button type="button" className="more" onClick={() => setAll(!all)}>{all ? 'Show only 10' : `Show all ${sorted.length} players`}</button>
        )}
        <p className="note">
          All three methods can be compared for {data.site.coverage.matched} of {data.site.coverage.latest} players.
          A dash means an older table is missing some or all of that player’s shots because the name was spelled
          more than one way. If no shots were missing, we added the player’s rows together.
        </p>
      </Card>
    </>
  )
}


export function Paper({ data }: { data: Dataset }) {
  const { gap, labelDrift, paperLuck, updated } = data.site
  const first = labelDrift[0]
  const last = labelDrift[labelDrift.length - 1]
  const seasonStep = gap.steps.find((s) => s.key === 'seasons')!.mean_abs_change
  const overlap = gap.steps.find((s) => s.key === 'overlap')!.mean_abs_change
  const latest = Math.max(...data.rows.map((r) => r.season))
  const shai = data.rows.find((r) => r.season === latest && r.name === 'Shai Gilgeous-Alexander')
  const shaiGap = shai && shai.twelve !== null ? shai.spoe - shai.twelve : 0
  const at200 = (tiers: { min_shots: number; r: number }[]) => tiers.find((x) => x.min_shots === 200)!.r.toFixed(3)
  const rows: [string, string, string, string][] = [
    ['Lasting skill', pct(paperLuck.reliability, 1), pct(updated.all.reliability, 1), pct(updated.from_2017.reliability, 1)],
    ['Year-to-year link, 200+ shots (r)', paperLuck.tiers.find((x) => x.min === 200)!.r.toFixed(3), at200(updated.all.tiers), at200(updated.from_2017.tiers)],
    ['Can’t tell from average', pct(paperLuck.notDistinguishable / paperLuck.n, 1),
      pct(updated.all.not_distinguishable / updated.all.n_player_seasons, 1),
      pct(updated.from_2017.not_distinguishable / updated.from_2017.n_player_seasons, 1)],
    ['Player-seasons', paperLuck.n.toLocaleString(), updated.all.n_player_seasons.toLocaleString(), updated.from_2017.n_player_seasons.toLocaleString()],
  ]

  return (
    <Section id="paper" kicker="Inside the paper" title="What we did, and what we checked"
      answer={<>The paper used two ways to measure SPOE. Afterward, we added a third to find out why they disagreed.
        Some players’ numbers change, but the main findings about skill and luck hold up.</>}>
      <h3 className="block-title">How the paper works</h3>
      <ol className="steps">
        {STEPS.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}
      </ol>

      <h3 className="block-title" id="three-ways">Three ways to measure SPOE</h3>
      <p className="intro">All three count the same points scored. What changes is how many points they expect from an average shooter.</p>
      <div className="methods">
        {METHODS.map((m) => (
          <article className="card" key={m.key}>
            <p className="method-tag"><span className={`key ${m.tone}`} aria-hidden="true" />{m.tag}</p>
            <h4>{m.title}</h4>
            <p>{m.what}</p>
            <dl>{m.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            <p><strong>Used for:</strong> {m.use}</p>
            <p><strong>Watch out for:</strong> {m.limit}</p>
          </article>
        ))}
      </div>
      <Comparison data={data} />

      <h3 className="block-title">Why don’t the numbers match?</h3>
      {shaiGap > 0 && (
        <p className="margin-note">
          Watch Shai Gilgeous-Alexander. The 12-season result is <strong>{shaiGap.toFixed(1)} points lower</strong> than
          the same-season one. A big reason: older seasons expect today’s pull-ups and step-backs to go in too often.
        </p>
      )}
      <div className="grid-2">
        <Card title="Mostly, it’s which seasons the model learns from"
          sub={`Average change in a player’s 2024–25 SPOE at each step from the paper’s method to the 12-season method (${gap.n_players} players).`}>
          <Bars from={0} to={Math.max(...gap.steps.map((s) => s.mean_abs_change))} ariaLabel="Average SPOE change at each step"
            rows={gap.steps.map((s) => ({
              label: GAP_LABEL[s.key], value: s.mean_abs_change, text: `${s.mean_abs_change.toFixed(1)} pts`, emphasis: s.key === 'seasons',
            }))} />
          <p className="note">
            Scoring only unseen shots changes a player’s SPOE by about {overlap.toFixed(1)} points. Learning from other
            seasons changes it by about {seasonStep.toFixed(1)}. We made the changes in this order, and a different order
            could shift the amounts. The middle step also includes tiny rounding differences in the model settings.
          </p>
        </Card>
        <Card title="“Pull-up” didn’t always mean the same thing"
          sub={`From ${first.season} to ${last.season}, the share of shots labeled “Pullup Jump shot” rose and the share that went in fell.`}>
          <div className="mini-charts">
            <div><h4>Share of all shots</h4>
              <LineChart y={[0, 15]} yTicks={[0, 5, 10, 15]} fy={(v) => `${v}%`} ariaLabel="Pull-up share of all shots by season"
                points={labelDrift.map((d) => ({ label: d.season, y: d.share }))} /></div>
            <div><h4>Pull-ups made</h4>
              <LineChart y={[30, 65]} yTicks={[30, 40, 50, 60]} fy={(v) => `${v}%`} ariaLabel="Percentage of pull-ups made by season"
                points={labelDrift.map((d) => ({ label: d.season, y: d.fg }))} /></div>
          </div>
          <p className="note">
            The data suggests labeling changed, though real changes in how teams play may also matter. A model trained
            on older seasons expects today’s pull-ups to go in too often. That lowers SPOE for players who take a
            lot of them.
          </p>
          <TableView summary="See the numbers">
            <table>
              <thead><tr><th>Season</th><th className="num">Share of shots</th><th className="num">Made</th></tr></thead>
              <tbody>{labelDrift.map((d) => <tr key={d.season}><td>{d.season}</td><td className="num">{d.share}%</td><td className="num">{d.fg}%</td></tr>)}</tbody>
            </table>
          </TableView>
        </Card>
      </div>

      <Card title="Do the main findings hold up?" sub="Yes. Using only the more reliable seasons, the estimates of lasting skill and the year-to-year link are a little lower, and slightly more results can’t be told apart from average.">
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Main findings compared">
          <table>
            <thead><tr><th>Finding</th>
              <th className="num"><Source kind="paper" /></th>
              <th className="num"><Source kind="updated" /><br />All seasons</th>
              <th className="num"><Source kind="updated" /><br />{seasonLabel(updated.method.caution_before)} onward</th></tr></thead>
            <tbody>{rows.map(([name, ...cells]) => (
              <tr key={name}><td>{name}</td>{cells.map((c, i) => <td className="num" key={i}>{c}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </Section>
  )
}
