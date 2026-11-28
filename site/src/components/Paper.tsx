import { Fragment, useMemo, useState } from 'react'
import type { Dataset, PlayerSeason } from '../data'
import { pct, plain, seasonLabel, signed } from '../data'
import { useText } from '../i18n'
import { Bars, LineChart, TableView, Tooltip, useWidth } from './charts'
import { Card, Legend, Section, Source } from './ui'

type Method = 'paper' | 'twelve' | 'spoe'
type SortKey = Method | 'name' | 'shots'

const METHODS: { key: Method; tone: string; inputs: number }[] = [
  { key: 'paper', tone: 'm1', inputs: 70 },
  { key: 'twelve', tone: 'm2', inputs: 33 },
  { key: 'spoe', tone: 'm3', inputs: 33 },
]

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
  const t = useText().paper
  const short = (key: Method) => t.methods[key].short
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
        <svg width={width} height={H} role="group" aria-label={t.compare.chart}>
          {ticks.map((v) => (
            <g key={v}>
              <line className={v === 0 ? 'zero' : 'grid'} x1={sx(v)} x2={sx(v)} y1={0} y2={last} />
              <text className="tick" x={sx(v)} y={last + 20} textAnchor="middle">{signed(v, 0)}</text>
            </g>
          ))}
          {rows.map((r, i) => {
            const y = i * rowH + rowH / 2
            const shown = METHODS.filter((m) => r[m.key] !== null)
            const xs = shown.map((m) => sx(r[m.key]!))
            const max = Math.floor(left / 7.2)
            return (
              <g key={r.player} tabIndex={0} role="img"
                aria-label={`${r.name}. ${shown.map((m) => `${short(m.key)}: ${signed(r[m.key]!)}`).join(', ')}`}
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
        lines: METHODS.map((m) => `${short(m.key)}: ${hot[m.key] === null ? t.compare.missingShort : signed(hot[m.key]!)}`),
      } : null} />
    </div>
  )
}

function Comparison({ data }: { data: Dataset }) {
  const text = useText()
  const t = text.paper.compare
  const short = (key: Method) => text.paper.methods[key].short
  const paperSeason = data.site.paperSeason // this section always explains the paper
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'paper', desc: true })
  const [all, setAll] = useState(false)

  const sorted = useMemo(() => {
    const q = plain(query)
    return data.rows
      .filter((r) => r.season === paperSeason && plain(r.name).includes(q))
      .sort((a, b) => {
        const x = a[sort.key]
        const y = b[sort.key]
        if (x === null || y === null) return Number(x === null) - Number(y === null) // blanks last
        const order = typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y)
        return sort.desc ? -order : order
      })
  }, [data.rows, paperSeason, query, sort])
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
        <label>{t.find(seasonLabel(paperSeason))}
          <input type="search" value={query} placeholder={t.placeholder} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <Card title={t.title(seasonLabel(paperSeason))} sub={t.sub}>
        <Legend items={METHODS.map((m) => ({ tone: m.tone, text: short(m.key) }))} />
        {sorted.length > 0 ? <MethodDots rows={sorted.slice(0, 10)} /> : <p role="status">{t.none(query)}</p>}
        {sorted.length > 0 && (
          <div className={`table-scroll compare${all ? ' capped' : ''}`} tabIndex={0} role="region" aria-label={t.table}>
            <table>
              <thead><tr>
                {header('name', text.luck.head.player)}{header('shots', text.luck.head.shots)}
                {METHODS.map((m) => <Fragment key={m.key}>{header(m.key, short(m.key), m.tone)}</Fragment>)}
              </tr></thead>
              <tbody>{shown.map((r) => (
                <tr key={r.player}><td>{r.name}</td><td className="num">{r.shots.toLocaleString()}</td>
                  {METHODS.map((m) => <td className="num" key={m.key}>{r[m.key] === null ? <span title={t.missing}>—</span> : signed(r[m.key]!)}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {sorted.length > 10 && (
          <button type="button" className="more" onClick={() => setAll(!all)}>{all ? t.less : t.more(sorted.length)}</button>
        )}
        <p className="note">
          {t.note(data.site.coverage.matched, data.site.coverage.total)}
        </p>
      </Card>
    </>
  )
}


export function Paper({ data }: { data: Dataset }) {
  const text = useText()
  const t = text.paper
  const { gap, labelDrift, paperLuck, updated } = data.site
  const first = labelDrift[0]
  const last = labelDrift[labelDrift.length - 1]
  const seasonStep = gap.steps.find((s) => s.key === 'seasons')!.mean_abs_change
  const overlap = gap.steps.find((s) => s.key === 'overlap')!.mean_abs_change
  const paperSeason = data.site.paperSeason // this section always explains the paper
  const shai = data.rows.find((r) => r.season === paperSeason && r.name === 'Shai Gilgeous-Alexander')
  const shaiGap = shai && shai.twelve !== null ? shai.spoe - shai.twelve : 0
  const at200 = (tiers: { min_shots: number; r: number }[]) => tiers.find((x) => x.min_shots === 200)!.r.toFixed(3)
  const rows: [string, string, string, string][] = [
    [t.holds.skill, pct(paperLuck.reliability, 1), pct(updated.all.reliability, 1), pct(updated.from_2017.reliability, 1)],
    [t.holds.link, paperLuck.tiers.find((x) => x.min === 200)!.r.toFixed(3), at200(updated.all.tiers), at200(updated.from_2017.tiers)],
    [t.holds.unclear, pct(paperLuck.notDistinguishable / paperLuck.n, 1),
      pct(updated.all.not_distinguishable / updated.all.n_player_seasons, 1),
      pct(updated.from_2017.not_distinguishable / updated.from_2017.n_player_seasons, 1)],
    [t.holds.count, paperLuck.n.toLocaleString(), updated.all.n_player_seasons.toLocaleString(), updated.from_2017.n_player_seasons.toLocaleString()],
  ]

  return (
    <Section id="paper" kicker={t.kicker} title={t.title} answer={t.answer}>
      <h3 className="block-title">{t.stepsTitle}</h3>
      <ol className="steps">
        {t.steps.map(([title, body]) => <li key={title}><strong>{title}</strong><span>{body}</span></li>)}
      </ol>

      <h3 className="block-title" id="three-ways">{t.waysTitle}</h3>
      <p className="intro">{t.waysIntro}</p>
      <div className="methods">
        {METHODS.map((m) => {
          const way = t.methods[m.key]
          return (
            <article className="card" key={m.key}>
              <p className="method-tag"><span className={`key ${m.tone}`} aria-hidden="true" />{way.tag}</p>
              <h4>{way.title}</h4>
              <p>{way.what}</p>
              <dl>
                <div><dt>{t.learns}</dt><dd>{way.learns}</dd></div>
                <div><dt>{t.scores}</dt><dd>{way.scores}</dd></div>
                <div><dt>{t.inputs}</dt><dd>{m.inputs}</dd></div>
              </dl>
              <p><strong>{t.usedFor}</strong> {way.use}</p>
              <p><strong>{t.watchOut}</strong> {way.limit}</p>
            </article>
          )
        })}
      </div>
      <Comparison data={data} />

      <h3 className="block-title">{t.whyTitle}</h3>
      {shaiGap > 0 && (
        <p className="margin-note">{t.shai(shaiGap.toFixed(1))}</p>
      )}
      <div className="grid-2">
        <Card title={t.gap.title} sub={t.gap.sub(gap.n_players)}>
          <Bars from={0} to={Math.max(...gap.steps.map((s) => s.mean_abs_change))} ariaLabel={t.gap.chart}
            rows={gap.steps.map((s) => ({
              label: t.gap[s.key], value: s.mean_abs_change, text: t.gap.pts(s.mean_abs_change.toFixed(1)), emphasis: s.key === 'seasons',
            }))} />
          <p className="note">{t.gap.note(overlap.toFixed(1), seasonStep.toFixed(1))}</p>
        </Card>
        <Card title={t.labels.title} sub={t.labels.sub(first.season, last.season)}>
          <div className="mini-charts">
            <div><h4>{t.labels.share}</h4>
              <LineChart y={[0, 15]} yTicks={[0, 5, 10, 15]} fy={(v) => `${v}%`} ariaLabel={t.labels.shareChart}
                points={labelDrift.map((d) => ({ label: d.season, y: d.share }))} /></div>
            <div><h4>{t.labels.made}</h4>
              <LineChart y={[30, 65]} yTicks={[30, 40, 50, 60]} fy={(v) => `${v}%`} ariaLabel={t.labels.madeChart}
                points={labelDrift.map((d) => ({ label: d.season, y: d.fg }))} /></div>
          </div>
          <p className="note">{t.labels.note}</p>
          <TableView summary={text.seeNumbers}>
            <table>
              <thead><tr><th>{t.labels.head.season}</th><th className="num">{t.labels.head.share}</th><th className="num">{t.labels.head.made}</th></tr></thead>
              <tbody>{labelDrift.map((d) => <tr key={d.season}><td>{d.season}</td><td className="num">{d.share}%</td><td className="num">{d.fg}%</td></tr>)}</tbody>
            </table>
          </TableView>
        </Card>
      </div>

      <Card title={t.holds.title} sub={t.holds.sub}>
        <div className="table-scroll" tabIndex={0} role="region" aria-label={t.holds.table}>
          <table>
            <thead><tr><th>{t.holds.finding}</th>
              <th className="num"><Source kind="paper" /></th>
              <th className="num"><Source kind="updated" /><br />{t.holds.allSeasons}</th>
              <th className="num"><Source kind="updated" /><br />{t.holds.onward(seasonLabel(updated.method.caution_before))}</th></tr></thead>
            <tbody>{rows.map(([name, ...cells]) => (
              <tr key={name}><td>{name}</td>{cells.map((c, i) => <td className="num" key={i}>{c}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </Section>
  )
}
