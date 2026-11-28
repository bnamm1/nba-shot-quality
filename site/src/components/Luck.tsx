import { useMemo, useState } from 'react'
import type { Dataset, PlayerSeason } from '../data'
import { pct, plain, seasonLabel, signed } from '../data'
import { RangeChart, Scatter, TableView } from './charts'
import type { Tone } from './charts'
import { Card, Legend, Section, Stat } from './ui'

const per100 = (r: PlayerSeason, v: number) => (v / r.shots) * 100
const tone = (r: PlayerSeason): Tone => (r.sig > 0 ? 'above' : r.sig < 0 ? 'below' : 'neutral')
const verdict = (r: PlayerSeason) =>
  r.sig > 0 ? 'Above average' : r.sig < 0 ? 'Below average' : 'Can’t tell from average'

export function Luck({ data }: { data: Dataset }) {
  const { site, rows, names } = data
  const caution = site.updated.method.caution_before
  const seasons = useMemo(() => [...new Set(rows.map((r) => r.season))].sort((a, b) => b - a), [rows])
  const [season, setSeason] = useState(seasons[0])
  const [player, setPlayer] = useState(() => Math.max(names.indexOf('Nikola Jokić'), 0))
  const [query, setQuery] = useState(names[player])
  const [tier, setTier] = useState(1)
  const [recent, setRecent] = useState(false)

  const inSeason = useMemo(() => rows.filter((r) => r.season === season), [rows, season])
  const career = useMemo(
    () => rows.filter((r) => r.player === player).sort((a, b) => a.season - b.season), [rows, player])
  const current = inSeason.find((r) => r.player === player)

  // Typical per-shot spread this season, recovered from each player's 95% range.
  const spread = useMemo(() => {
    const perShot = inSeason.map((r) => ((r.hi - r.lo) / 3.92) ** 2 / r.shots)
    return Math.sqrt(perShot.reduce((a, b) => a + b, 0) / perShot.length)
  }, [inSeason])
  const band = (n: number) => (1.96 * spread * 100) / Math.sqrt(n)

  const choose = (text: string) => {
    setQuery(text)
    const i = names.findIndex((n) => plain(n) === plain(text))
    if (i >= 0) setPlayer(i)
  }
  // Enter accepts a partial name and picks the match with the most recent season, then most shots.
  const acceptPartial = () => {
    const q = plain(query)
    if (!q || plain(names[player]) === q) return
    const exact = names.findIndex((n) => plain(n) === q)
    if (exact >= 0) return pick(exact)
    const match = rows.filter((r) => plain(r.name).includes(q))
      .sort((a, b) => b.season - a.season || b.shots - a.shots)[0]
    if (match) pick(match.player)
  }
  const pick = (i: number) => { setPlayer(i); setQuery(names[i]) }

  const all = site.updated.all
  const shown = recent ? site.updated.from_2017 : all
  const t = shown.tiers[tier]
  const maxShots = Math.ceil((Math.max(...inSeason.map((r) => r.shots)) + 20) / 200) * 200
  const limit = Math.ceil(Math.max(...inSeason.map((r) => Math.abs(per100(r, r.spoe)))) / 10) * 10
  const yTicks = Array.from({ length: limit / 10 + 1 }, (_, i) => -limit + i * 20)
  const top = [...inSeason].sort((a, b) => b.spoe - a.spoe).slice(0, 2).map((r) => String(r.player))
  const low = Math.floor(Math.min(0, ...career.map((r) => per100(r, r.lo))) / 20) * 20
  const high = Math.ceil(Math.max(20, ...career.map((r) => per100(r, r.hi))) / 20) * 20
  const careerTicks = Array.from({ length: (high - low) / 20 + 1 }, (_, i) => low + i * 20)

  return (
    <Section id="luck" kicker="Question 2" title="Is beating expectations skill or luck?"
      answer={<>It’s both. About {pct(all.reliability)} of the differences between players is lasting skill. But
        one season usually isn’t enough to tell: {pct(all.not_distinguishable / all.n_player_seasons)} of
        player-seasons can’t be told apart from average.</>}>
      <p className="aside">
        <strong>SPOE</strong> (Shooting Performance Over Expectation) is a player’s points from shots minus the
        points an average shooter would be expected to score on the same shots. Free throws don’t count.
      </p>

      <div className="filters">
        <label>Season
          <select value={season} onChange={(e) => setSeason(Number(e.target.value))}>
            {seasons.map((s) => <option key={s} value={s}>{seasonLabel(s)}</option>)}
          </select>
        </label>
        <label>Find a player
          <input list="player-names" value={query} autoComplete="off" placeholder="Start typing a name"
            onChange={(e) => choose(e.target.value)} onFocus={(e) => e.target.select()}
            onKeyDown={(e) => { if (e.key === 'Enter') acceptPartial() }}
            onBlur={() => setQuery(names[player])} />
        </label>
        <datalist id="player-names">{[...names].sort((a, b) => a.localeCompare(b)).map((n) => <option key={n} value={n} />)}</datalist>
      </div>
      {season < caution && (
        <p className="warning"><strong>Use with caution.</strong> Before {seasonLabel(caution)}, some shot labels
          seem to depend on whether the shot went in, so these results are less reliable.</p>
      )}

      <Card title={`Who stood out from luck in ${seasonLabel(season)}?`} source="updated"
        sub={`Each dot is a player with at least ${site.updated.method.min_shots} shots. The shaded area is roughly where luck alone could put an average shooter. It narrows as shots add up. Choose a dot to see that player’s seasons.`}>
        <Legend items={[
          { tone: 'above', text: `Above average (${inSeason.filter((r) => r.sig > 0).length})` },
          { tone: 'neutral', text: `Can’t tell (${inSeason.filter((r) => r.sig === 0).length})` },
          { tone: 'below', text: `Below average (${inSeason.filter((r) => r.sig < 0).length})` },
        ]} />
        <Scatter x={[60, maxShots]} y={[-limit, limit]}
          xTicks={Array.from({ length: Math.floor(maxShots / 400) }, (_, i) => (i + 1) * 400)} yTicks={yTicks}
          fx={(v) => v.toLocaleString()} fy={(v) => signed(v, 0)}
          xLabel="Shots taken" yLabel="Points over expected per 100 shots"
          ariaLabel={`Shots taken against SPOE per 100 shots for ${inSeason.length} players.`}
          selected={String(player)} labelled={top} onSelect={(id) => pick(Number(id))}
          under={(sx, sy) => {
            const xs = Array.from({ length: 60 }, (_, i) => 100 + ((maxShots - 100) * i) / 59)
            const edge = (sign: number) => xs.map((n) => `${sx(n)},${sy(sign * band(n))}`)
            return (
              <>
                <polygon className="band" points={[...edge(1), ...edge(-1).reverse()].join(' ')} />
                <line className="zero" x1={sx(60)} x2={sx(maxShots)} y1={sy(0)} y2={sy(0)} />
              </>
            )
          }}
          points={inSeason.map((r) => ({
            id: String(r.player), x: r.shots, y: per100(r, r.spoe), tone: tone(r), label: r.name,
            value: `${signed(r.spoe)} points`,
            lines: [r.name, `95% range: ${signed(r.lo, 0)} to ${signed(r.hi, 0)}`, `${r.shots.toLocaleString()} shots`, verdict(r)],
          }))} />
        <p className="note">Colors use each player’s own 95% range, so a few dots near the edge may not match the shaded area.</p>
        <TableView summary={`See all ${inSeason.length} players`}>
          <table>
            <thead><tr><th>Player</th><th className="num">Shots</th><th className="num">SPOE</th><th className="num">95% range</th><th>Result</th></tr></thead>
            <tbody>{[...inSeason].sort((a, b) => b.spoe - a.spoe).map((r) => (
              <tr key={r.player}><td>{r.name}</td><td className="num">{r.shots.toLocaleString()}</td><td className="num">{signed(r.spoe)}</td>
                <td className="num">{signed(r.lo, 0)} to {signed(r.hi, 0)}</td><td>{verdict(r)}</td></tr>
            ))}</tbody>
          </table>
        </TableView>
      </Card>

      <div className="grid-2">
        <Card title={names[player]} source="updated"
          sub={current
            ? `${seasonLabel(season)}: ${signed(current.spoe)} points on ${current.shots.toLocaleString()} shots. ${verdict(current)}.`
            : `No ${seasonLabel(season)} result: fewer than ${site.updated.method.min_shots} shots that season.`}>
          <Legend items={[
            { tone: 'above', text: 'Above average' }, { tone: 'neutral', text: 'Can’t tell' }, { tone: 'below', text: 'Below average' },
          ]} />
          <RangeChart y={[low, high]} yTicks={careerTicks} fy={(v) => signed(v, 0)} yLabel="SPOE per 100 shots, with 95% range"
            ariaLabel={`${names[player]}: SPOE per 100 shots by season`}
            points={career.map((r) => ({
              key: String(r.season), label: `’${String(r.season + 1).slice(-2)}`, y: per100(r, r.spoe),
              lo: per100(r, r.lo), hi: per100(r, r.hi), tone: tone(r), emphasis: r.season === season,
              value: `${signed(per100(r, r.spoe))} per 100 shots`,
              lines: [`${signed(r.spoe)} total on ${r.shots.toLocaleString()} shots`, verdict(r)],
            }))} />
          {career.some((r) => r.season < caution) && <p className="note">Labels show the year each season ended. Use caution through ’{String(caution).slice(-2)}.</p>}
          <TableView summary="See every season">
            <table>
              <thead><tr><th>Season</th><th className="num">Shots</th><th className="num">SPOE</th><th className="num">95% range</th></tr></thead>
              <tbody>{career.map((r) => (
                <tr key={r.season}><td>{seasonLabel(r.season)}{r.season < caution && ' (caution)'}</td><td className="num">{r.shots.toLocaleString()}</td>
                  <td className="num">{signed(r.spoe)}</td><td className="num">{signed(r.lo, 0)} to {signed(r.hi, 0)}</td></tr>
              ))}</tbody>
            </table>
          </TableView>
        </Card>

        <Card title="More shots reveal more skill" source="updated"
          sub="This tracks how closely a player’s SPOE matches from one season to the next: 0 means no link, and 1 means a perfect link.">
          <div className="filters inner">
            <label className="slider">At least {t.min_shots} shots in both seasons
              <input type="range" min={0} max={shown.tiers.length - 1} step={1} value={tier}
                aria-valuetext={`At least ${t.min_shots} shots`} onChange={(e) => setTier(Number(e.target.value))} />
            </label>
            <label className="check">
              <input type="checkbox" checked={recent} onChange={(e) => setRecent(e.target.checked)} />
              Only {seasonLabel(caution)} onward
            </label>
          </div>
          <div className="stats tight">
            <Stat label="Year-to-year link (r)" value={t.r.toFixed(2)} />
            <Stat label="Season pairs" value={t.n_pairs.toLocaleString()} />
            <Stat label="Lasting skill (100+ shots)" value={pct(shown.reliability)} />
          </div>
          <RangeChart height={230} y={[0, 1]} yTicks={[0, 0.5, 1]} fy={(v) => v.toFixed(1)} yLabel="Year-to-year link (r), with 95% range"
            ariaLabel="Year-to-year link by minimum number of shots"
            points={shown.tiers.map((x, i) => ({
              key: String(x.min_shots), label: `${x.min_shots}+`, y: x.r, lo: x.ci_lo, hi: x.ci_hi, tone: 'main' as const,
              emphasis: i === tier, value: `r = ${x.r.toFixed(3)}`,
              lines: [`95% range: ${x.ci_lo.toFixed(2)} to ${x.ci_hi.toFixed(2)}`, `${x.n_pairs.toLocaleString()} season pairs`],
            }))} />
          <TableView summary="See the numbers">
            <table>
              <thead><tr><th className="num">Min. shots</th><th className="num">r</th><th className="num">95% range</th><th className="num">Pairs</th></tr></thead>
              <tbody>{shown.tiers.map((x) => (
                <tr key={x.min_shots}><td className="num">{x.min_shots}</td><td className="num">{x.r.toFixed(3)}</td>
                  <td className="num">{x.ci_lo.toFixed(2)}–{x.ci_hi.toFixed(2)}</td><td className="num">{x.n_pairs.toLocaleString()}</td></tr>
              ))}</tbody>
            </table>
          </TableView>
        </Card>
      </div>
    </Section>
  )
}
