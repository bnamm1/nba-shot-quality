import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { useText } from '../i18n'

export type Tone = 'above' | 'below' | 'neutral' | 'main'
type Scale = (v: number) => number

/** Rough text width. Korean letters are about twice as wide as English ones. */
export const textWidth = (text: string, latin: number, korean: number) =>
  [...text].reduce((w, c) => w + (/[가-힣]/.test(c) ? korean : latin), 0)

const linear = (d: [number, number], r: [number, number]): Scale => (v) =>
  r[0] + ((v - d[0]) / (d[1] - d[0])) * (r[1] - r[0])

/** Width of the container in CSS pixels, so chart text never scales. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  // Measure before the first paint, so charts never start out blank.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.getBoundingClientRect().width)
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

export interface Tip { x: number; y: number; value: string; lines: string[] }

export function Tooltip({ tip, width }: { tip: Tip | null; width: number }) {
  if (!tip) return null
  // Sit to the right of the mark unless there's no room there.
  const flip = tip.x + 234 > width && tip.x > width / 2
  return (
    <div
      className="tooltip"
      style={{ left: tip.x, top: tip.y, transform: `translate(${flip ? 'calc(-100% - 12px)' : '12px'}, -50%)` }}
    >
      <strong>{tip.value}</strong>
      {tip.lines.map((l) => <span key={l}>{l}</span>)}
    </div>
  )
}

function Axes(p: {
  sx: Scale; sy: Scale; xTicks: number[]; yTicks: number[]
  fx: (v: number) => string; fy: (v: number) => string
  left: number; right: number; top: number; bottom: number
  xLabel?: string; yLabel?: string
}) {
  return (
    <g aria-hidden="true">
      {p.yTicks.map((t) => (
        <g key={`y${t}`}>
          <line className="grid" x1={p.left} x2={p.right} y1={p.sy(t)} y2={p.sy(t)} />
          <text className="tick" x={p.left - 8} y={p.sy(t)} dy="0.32em" textAnchor="end">{p.fy(t)}</text>
        </g>
      ))}
      {p.xTicks.map((t) => (
        <text key={`x${t}`} className="tick" x={p.sx(t)} y={p.bottom + 18} textAnchor="middle">{p.fx(t)}</text>
      ))}
      <line className="axis" x1={p.left} x2={p.right} y1={p.bottom} y2={p.bottom} />
      {p.xLabel && <text className="axis-label" x={(p.left + p.right) / 2} y={p.bottom + 38} textAnchor="middle">{p.xLabel}</text>}
      {p.yLabel && <text className="axis-label" x={0} y={12}>{p.yLabel}</text>}
    </g>
  )
}

export interface ScatterPoint {
  id: string; x: number; y: number; tone: Tone
  label: string; value: string; lines: string[]
}

/** Scatter with nearest-point hover, click to select and arrow-key browsing. */
export function Scatter(p: {
  points: ScatterPoint[]
  x: [number, number]; y: [number, number]
  xTicks: number[]; yTicks: number[]
  fx?: (v: number) => string; fy?: (v: number) => string
  xLabel: string; yLabel: string; ariaLabel: string
  height?: number; selected?: string | null; labelled?: string[]
  onSelect?: (id: string) => void
  under?: (sx: Scale, sy: Scale) => ReactNode
}) {
  const t = useText()
  const [ref, width] = useWidth<HTMLDivElement>()
  const [active, setActive] = useState<string | null>(null)
  const clip = useId()
  const H = p.height ?? 420
  const box = { left: 46, right: Math.max(width - 14, 60), top: 30, bottom: H - 48 }
  const sx = linear(p.x, [box.left, box.right])
  const sy = linear(p.y, [box.bottom, box.top])
  const byId = new Map(p.points.map((q) => [q.id, q]))
  const hot = active ? byId.get(active) : undefined

  const nearest = (e: PointerEvent<SVGSVGElement>): string | null => {
    const r = e.currentTarget.getBoundingClientRect()
    const mx = e.clientX - r.left
    const my = e.clientY - r.top
    let best: string | null = null
    let dist = 28 ** 2
    for (const q of p.points) {
      const d = (sx(q.x) - mx) ** 2 + (sy(q.y) - my) ** 2
      if (d < dist) { dist = d; best = q.id }
    }
    return best
  }

  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (step) {
      e.preventDefault()
      const order = [...p.points].sort((a, b) => a.x - b.x || a.y - b.y)
      const from = order.findIndex((q) => q.id === (active ?? p.selected))
      setActive(order[(from + step + order.length) % order.length]?.id ?? null)
    } else if ((e.key === 'Enter' || e.key === ' ') && active) {
      e.preventDefault()
      p.onSelect?.(active)
    } else if (e.key === 'Escape') setActive(null)
  }

  // Place the selected label first, then drop any other label that would touch one already placed.
  const named = [...new Set([...(p.selected ? [p.selected] : []), ...(p.labelled ?? [])])]
  const labels: { id: string; text: string; x: number; y: number; flip: boolean; x0: number; x1: number }[] = []
  for (const id of named) {
    const q = byId.get(id)
    if (!q) continue
    const w = textWidth(q.label, 7.6, 14)
    const flip = sx(q.x) + 11 + w > box.right
    const x = sx(q.x) + (flip ? -11 : 11)
    const [x0, x1] = flip ? [x - w, x] : [x, x + w]
    const y = sy(q.y)
    if (labels.every((l) => Math.abs(l.y - y) > 18 || x1 < l.x0 || x0 > l.x1)) labels.push({ id, text: q.label, x, y, flip, x0, x1 })
  }
  // Draw highlighted points last so they sit on top.
  const ordered = [...p.points].sort(
    (a, b) => Number(a.id === p.selected || a.id === active) - Number(b.id === p.selected || b.id === active),
  )

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg
          width={width} height={H} role="group" tabIndex={0}
          aria-label={`${p.ariaLabel} ${t.chartKeys(Boolean(p.onSelect))}`}
          onPointerMove={(e) => setActive(nearest(e))}
          onPointerLeave={() => setActive(null)}
          onPointerUp={(e) => { const id = nearest(e); if (id) p.onSelect?.(id) }}
          onBlur={() => setActive(null)}
          onKeyDown={onKey}
        >
          <clipPath id={clip}>
            <rect x={box.left} y={box.top} width={box.right - box.left} height={box.bottom - box.top} />
          </clipPath>
          <g clipPath={`url(#${clip})`}>{p.under?.(sx, sy)}</g>
          <Axes {...box} sx={sx} sy={sy} xTicks={p.xTicks} yTicks={p.yTicks}
            fx={p.fx ?? String} fy={p.fy ?? String} xLabel={p.xLabel} yLabel={p.yLabel} />
          {ordered.map((q) => {
            const on = q.id === p.selected || q.id === active
            return <circle key={q.id} className={`dot ${q.tone}${on ? ' on' : ''}`} cx={sx(q.x)} cy={sy(q.y)} r={on ? 7 : 4.5} />
          })}
          {labels.map((l) => (
            <text key={l.id} className="dot-label" x={l.x} y={l.y} dy="0.32em" textAnchor={l.flip ? 'end' : 'start'}>{l.text}</text>
          ))}
        </svg>
      )}
      <Tooltip width={width} tip={hot ? { x: sx(hot.x), y: sy(hot.y), value: hot.value, lines: hot.lines } : null} />
      <span className="sr-only" aria-live="polite">{hot ? `${hot.value}. ${hot.lines.join('. ')}` : ''}</span>
    </div>
  )
}

export interface RangePoint {
  key: string; label: string; y: number; lo: number; hi: number
  tone: Tone; value: string; lines: string[]; emphasis?: boolean
}

/** A dot with its 95% range for each category, such as a season. */
export function RangeChart(p: {
  points: RangePoint[]; y: [number, number]; yTicks: number[]
  fy?: (v: number) => string; yLabel: string; ariaLabel: string; height?: number
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const H = p.height ?? 280
  const box = { left: 46, right: Math.max(width - 10, 60), top: 30, bottom: H - 30 }
  const band = (box.right - box.left) / Math.max(p.points.length, 1)
  const cx = (i: number) => box.left + band * (i + 0.5)
  const sy = linear(p.y, [box.bottom, box.top])
  const every = Math.ceil(54 / band)
  const hot = active === null ? null : p.points[active]
  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={H} role="group" aria-label={p.ariaLabel}>
          <Axes {...box} sx={(v) => v} sy={sy} xTicks={[]} yTicks={p.yTicks} fx={String} fy={p.fy ?? String} yLabel={p.yLabel} />
          {p.y[0] < 0 && <line className="zero" x1={box.left} x2={box.right} y1={sy(0)} y2={sy(0)} />}
          {p.points.map((q, i) => (
            <g key={q.key} tabIndex={0} role="img" aria-label={`${q.label}: ${q.value}. ${q.lines.join('. ')}`}
              onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
              <rect className="hit" x={cx(i) - band / 2} y={box.top} width={band} height={box.bottom - box.top} />
              <line className={`range ${q.tone}`} x1={cx(i)} x2={cx(i)} y1={sy(q.lo)} y2={sy(q.hi)} />
              <circle className={`dot ${q.tone}${q.emphasis || active === i ? ' on' : ''}`} cx={cx(i)} cy={sy(q.y)} r={q.emphasis || active === i ? 7 : 5} />
              {i % every === 0 && <text className="tick" x={cx(i)} y={box.bottom + 18} textAnchor="middle">{q.label}</text>}
            </g>
          ))}
        </svg>
      )}
      <Tooltip width={width} tip={hot && active !== null ? { x: cx(active), y: sy(hot.y), value: hot.value, lines: [hot.label, ...hot.lines] } : null} />
    </div>
  )
}

/** Horizontal bars with the value printed at the end of each bar. */
export function Bars(p: {
  rows: { label: string; value: number; text: string; emphasis?: boolean }[]
  from: number; to: number; ariaLabel: string; note?: string
}) {
  return (
    <div className="bars" role="group" aria-label={p.ariaLabel}>
      {p.rows.map((row) => (
        <div className="bar-row" key={row.label}>
          <span className="bar-label">{row.label}</span>
          <div className="bar-track">
            <div className={`bar${row.emphasis ? ' emphasis' : ''}`}
              style={{ width: `calc((100% - 64px) * ${Math.max((row.value - p.from) / (p.to - p.from), 0.004)})` }} />
            <span className="bar-value">{row.text}</span>
          </div>
        </div>
      ))}
      {p.note && <p className="note">{p.note}</p>}
    </div>
  )
}

/** One line over time, with a crosshair that snaps to the nearest point. */
export function LineChart(p: {
  points: { label: string; y: number }[]; y: [number, number]; yTicks: number[]
  fy: (v: number) => string; ariaLabel: string; height?: number
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const H = p.height ?? 220
  const n = p.points.length
  const box = { left: 44, right: Math.max(width - 46, 60), top: 14, bottom: H - 30 }
  const sx = linear([0, n - 1], [box.left, box.right])
  const sy = linear(p.y, [box.bottom, box.top])
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const t = (e.clientX - e.currentTarget.getBoundingClientRect().left - box.left) / (box.right - box.left)
    setActive(Math.max(0, Math.min(n - 1, Math.round(t * (n - 1)))))
  }
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    setActive((a) => Math.max(0, Math.min(n - 1, (a ?? (step > 0 ? -1 : n)) + step)))
  }
  const hot = active === null ? null : p.points[active]
  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={H} role="group" aria-label={p.ariaLabel} tabIndex={0}
          onPointerMove={move} onPointerLeave={() => setActive(null)} onKeyDown={onKey} onBlur={() => setActive(null)}>
          <Axes {...box} sx={sx} sy={sy} xTicks={[0, n - 1]} yTicks={p.yTicks} fx={(i) => p.points[i].label} fy={p.fy} />
          {active !== null && <line className="crosshair" x1={sx(active)} x2={sx(active)} y1={box.top} y2={box.bottom} />}
          <polyline className="line" points={p.points.map((q, i) => `${sx(i)},${sy(q.y)}`).join(' ')} />
          {[0, n - 1].map((i) => (
            <g key={i}>
              <circle className="dot main" cx={sx(i)} cy={sy(p.points[i].y)} r={5} />
              {/* Last label sits past the line; the first goes on the side the line moves away from. */}
              <text className="dot-label" x={sx(i) + (i ? 10 : 0)} textAnchor="start" dy={i ? '0.32em' : 0}
                y={sy(p.points[i].y) + (i ? 0 : p.points[n - 1].y > p.points[0].y ? 22 : -11)}>{p.fy(p.points[i].y)}</text>
            </g>
          ))}
          {active !== null && hot && <circle className="dot main on" cx={sx(active)} cy={sy(hot.y)} r={6} />}
        </svg>
      )}
      <Tooltip width={width} tip={hot && active !== null ? { x: sx(active), y: sy(hot.y), value: p.fy(hot.y), lines: [hot.label] } : null} />
    </div>
  )
}

export function TableView({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="table-view">
      <summary>{summary}</summary>
      <div className="table-scroll" tabIndex={0} role="region" aria-label={summary}>{children}</div>
    </details>
  )
}
