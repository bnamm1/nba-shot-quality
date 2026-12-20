import { useState } from 'react'
import type { SiteData, ZoneKey } from '../data'
import { fullSeasons, pct, seasonLabel } from '../data'
import { useText } from '../i18n'
import { textWidth } from './charts'
import { Source } from './ui'

type Point = [number, number]

/** Where the play starts, in court units (tenths of a foot, with the basket at 0, 0). */
const START: Point = [-150, 262]

/** Where each play ends, how it bends, and where its handwritten label goes. */
const PLAYS: Record<ZoneKey, { to: Point; bend: Point; at: Point }> = {
  rim: { to: [0, 18], bend: [-70, 150], at: [0, -22] },
  short: { to: [0, 106], bend: [-60, 200], at: [0, 88] },
  long2: { to: [-150, 104], bend: [-194, 180], at: [-150, 80] },
  corner3: { to: [234, 34], bend: [150, 300], at: [150, 14] },
  above3: { to: [90, 266], bend: [-30, 226], at: [90, 304] },
}

const DEFENDERS: Point[] = [[12, 168], [128, 92], [104, 172]]

/** A dashed pass-style route with an arrowhead that follows the end of the curve. */
function Route({ to, bend }: { to: Point; bend: Point }) {
  const angle = Math.atan2(to[1] - bend[1], to[0] - bend[0])
  const wing = (turn: number) => `${to[0] - 24 * Math.cos(angle + turn)} ${to[1] - 24 * Math.sin(angle + turn)}`
  return (
    <>
      <path className="route" d={`M${START.join(' ')}Q${bend.join(' ')} ${to.join(' ')}`} />
      <path className="arrow" d={`M${wing(0.5)}L${to.join(' ')}L${wing(-0.5)}`} />
    </>
  )
}

export function Overview({ site }: { site: SiteData }) {
  const t = useText()
  const [key, setKey] = useState<ZoneKey>('above3')
  const [season, setSeason] = useState(site.latestSeason)
  const { zones } = site.seasons[season]
  const zone = zones.find((z) => z.key === key) ?? zones[0]
  const play = PLAYS[zone.key]

  return (
    <section className="hero" id="top" aria-labelledby="top-title">
      <div className="play">
        <div className="play-copy">
          <h1 id="top-title">{t.overview.title}</h1>
          <p className="lede">{t.overview.lede(site.updated.latest.n_shots)}</p>
        </div>

        {/* The buttons below do the same job for keyboards and screen readers. */}
        <svg className="court" viewBox="-256 -56 512 378" aria-hidden="true">
          <g className="court-lines">
            <path d="M-250 320V-50H250V320" />
            <path d="M-80 -50V142H80V-50" />
            <path d="M-60 142A60 60 0 0 0 60 142" />
            <path d="M-220 -50V89.5A237.5 237.5 0 0 0 220 89.5V-50" />
            <path d="M-30 -7.5H30" />
            <circle r="7.5" />
          </g>
          {DEFENDERS.map(([x, y]) => (
            <path key={`${x},${y}`} className="defender" d={`M${x - 10} ${y - 10}l20 20m0-20-20 20`} />
          ))}
          <Route to={play.to} bend={play.bend} />
          <circle className="shooter" cx={START[0]} cy={START[1]} r="13" />
          {zones.map((z) => {
            const [x, y] = PLAYS[z.key].at
            const label = `${t.zones[z.key].court} ${z.pps.toFixed(2)}`
            return (
              <g key={z.key} className={`zone${z.key === key ? ' on' : ''}`} onClick={() => setKey(z.key)}>
                <ellipse cx={x} cy={y - 7} rx={textWidth(label, 9.6, 19) / 2 + 14} ry="19" transform={`rotate(-2 ${x} ${y})`} />
                <text x={x} y={y}>{label}</text>
              </g>
            )
          })}
        </svg>

        <div className="picker">
          <div className="picker-head">
            <h2 id="picker-title">{t.overview.pick}</h2>
            <Source kind="league" />
          </div>
          <div className="filters">
            <label>{t.luck.season}
              <select value={season} onChange={(e) => setSeason(Number(e.target.value))}>
                {fullSeasons(site).map((s) => <option key={s} value={s}>{seasonLabel(s)}</option>)}
              </select>
            </label>
          </div>
          <div className="chips" role="group" aria-labelledby="picker-title">
            {zones.map((z) => (
              <button key={z.key} type="button" aria-pressed={z.key === key} onClick={() => setKey(z.key)}>{t.zones[z.key].name}</button>
            ))}
          </div>
          <p className="worth" aria-live="polite">
            <strong>{zone.pps.toFixed(2)}</strong>
            <span>{t.overview.perShot}<br />{t.overview.worth(zone.value, pct(zone.fg, 1))}</span>
          </p>
          <p className="note">
            {t.overview.note(seasonLabel(season))}
            {zone.key === 'above3' && (season === site.paperSeason ? t.overview.heaves : t.overview.heavesOut)}
          </p>
        </div>
      </div>

      <nav className="questions" aria-label={t.questionsLabel}>
        {(['model', 'luck', 'winning'] as const).map((id, i) => <a key={id} href={`#${id}`}>{t.questions[i]}</a>)}
      </nav>
    </section>
  )
}
