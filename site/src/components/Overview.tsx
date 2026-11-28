import { useState } from 'react'
import type { SiteData } from '../data'
import { pct } from '../data'
import { Source } from './ui'

type Point = [number, number]

/** Where the play starts, in court units (tenths of a foot, with the basket at 0, 0). */
const START: Point = [-150, 262]

/** Where each play ends, how it bends, and where its handwritten label goes. */
const PLAYS: Record<string, { to: Point; bend: Point; label: string; at: Point; w: number }> = {
  rim: { to: [0, 18], bend: [-70, 150], label: 'rim', at: [0, -22], w: 52 },
  short: { to: [0, 106], bend: [-60, 200], label: 'short', at: [0, 88], w: 60 },
  long2: { to: [-142, 104], bend: [-190, 180], label: 'long', at: [-142, 80], w: 58 },
  corner3: { to: [234, 34], bend: [150, 300], label: 'corner', at: [150, 14], w: 68 },
  above3: { to: [90, 266], bend: [-30, 226], label: 'above the break', at: [90, 304], w: 112 },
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
  const [key, setKey] = useState('above3')
  const zone = site.zones.find((z) => z.key === key) ?? site.zones[0]
  const play = PLAYS[zone.key]

  return (
    <section className="hero" id="top" aria-labelledby="top-title">
      <div className="play">
        <div className="play-copy">
          <h1 id="top-title">Good shots, or good shooters?</h1>
          <p className="lede">
            When an NBA team scores, two things are at work: the shots it creates and the players who
            take them. This project uses free, public data from {(site.updated.method.n_shots / 1e6).toFixed(2)} million
            shots to tell them apart.
          </p>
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
          {site.zones.map((z) => {
            const p = PLAYS[z.key]
            if (!p) return null
            return (
              <g key={z.key} className={`zone${z.key === key ? ' on' : ''}`} onClick={() => setKey(z.key)}>
                <ellipse cx={p.at[0]} cy={p.at[1] - 7} rx={p.w} ry="19" transform={`rotate(-2 ${p.at.join(' ')})`} />
                <text x={p.at[0]} y={p.at[1]}>{p.label} {z.pps.toFixed(2)}</text>
              </g>
            )
          })}
        </svg>

        <div className="picker">
          <div className="picker-head">
            <h2 id="picker-title">Draw up a shot</h2>
            <Source kind="league" />
          </div>
          <div className="chips" role="group" aria-labelledby="picker-title">
            {site.zones.map((z) => (
              <button key={z.key} type="button" aria-pressed={z.key === key} onClick={() => setKey(z.key)}>{z.name}</button>
            ))}
          </div>
          <p className="worth" aria-live="polite">
            <strong>{zone.pps.toFixed(2)}</strong>
            <span>points per shot<br />{zone.value} points × {pct(zone.fg, 1)} made</span>
          </p>
          <p className="note">
            Actual 2024–25 averages. The model goes further, using details such as shot type, timing and
            the opponent’s past defense to estimate each shot’s chance of going in.
            {zone.key === 'above3' && ' Long heaves count here too.'}
          </p>
        </div>
      </div>

      <nav className="questions" aria-label="The three questions">
        <a href="#model">Can public data judge a shot?</a>
        <a href="#luck">Is beating expectations skill or luck?</a>
        <a href="#winning">How much does shot quality explain winning?</a>
      </nav>
    </section>
  )
}
