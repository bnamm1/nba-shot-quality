import { useMemo, useState } from 'react'
import type { Dataset, PlayerSeason } from '../data'
import { pct, plain, seasonLabel, signed } from '../data'
import { useText } from '../i18n'
import { RangeChart, Scatter, TableView } from './charts'
import type { Tone } from './charts'
import { Card, Legend, Section, Stat } from './ui'

const per100 = (r: PlayerSeason, v: number) => (v / r.shots) * 100
const tone = (r: PlayerSeason): Tone => (r.sig > 0 ? 'above' : r.sig < 0 ? 'below' : 'neutral')

export function Luck({ data }: { data: Dataset }) {
  const text = useText()
  const t = text.luck
  const verdict = (r: PlayerSeason) => (r.sig > 0 ? t.above : r.sig < 0 ? t.below : t.unclear)
  const { site, rows, names } = data
  const caution = site.updated.method.caution_before
  const minShots = site.updated.method.min_shots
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

  const choose = (value: string) => {
    setQuery(value)
    const i = names.findIndex((n) => plain(n) === plain(value))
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

  const { all, from_2017 } = site.updated.latest
  const shown = recent ? from_2017 : all
  const link = shown.tiers[tier]
  const maxShots = Math.ceil((Math.max(...inSeason.map((r) => r.shots)) + 20) / 200) * 200
  const limit = Math.ceil(Math.max(...inSeason.map((r) => Math.abs(per100(r, r.spoe)))) / 10) * 10
  const yTicks = Array.from({ length: limit / 10 + 1 }, (_, i) => -limit + i * 20)
  const top = [...inSeason].sort((a, b) => b.spoe - a.spoe).slice(0, 2).map((r) => String(r.player))
  const low = Math.floor(Math.min(0, ...career.map((r) => per100(r, r.lo))) / 20) * 20
  const high = Math.ceil(Math.max(20, ...career.map((r) => per100(r, r.hi))) / 20) * 20
  const careerTicks = Array.from({ length: (high - low) / 20 + 1 }, (_, i) => low + i * 20)
  const { links, groups } = site.newSeason.players
  const carried = links.find((x) => x.min_shots === 200) ?? links[0]
  const seasonsCompared = [seasonLabel(site.paperSeason), seasonLabel(site.latestSeason)] as const
  const carryGroups = [groups.above, groups['not distinguishable'], groups.below]
  const carryRows = [
    [t.carry.players, 'n_before'], [t.carry.returned(seasonsCompared[1]), 'n_returned'],
    [t.carry.positive, 'positive_after'], [t.above, 'above_after'], [t.below, 'below_after'],
  ] as const
  const range = (r: PlayerSeason) => t.to(signed(r.lo, 0), signed(r.hi, 0))

  return (
    <Section id="luck" kicker={text.kicker(2)} title={text.questions[1]}
      answer={t.answer(pct(all.reliability), pct(all.not_distinguishable / all.n_player_seasons))}>
      <p className="aside">{t.spoe}</p>

      <div className="filters">
        <label>{t.season}
          <select value={season} onChange={(e) => setSeason(Number(e.target.value))}>
            {seasons.map((s) => <option key={s} value={s}>{seasonLabel(s)}</option>)}
          </select>
        </label>
        <label>{t.findPlayer}
          <input list="player-names" value={query} autoComplete="off" placeholder={t.typeName}
            aria-describedby={t.namesNote ? 'names-note' : undefined}
            onChange={(e) => choose(e.target.value)} onFocus={(e) => e.target.select()}
            onKeyDown={(e) => { if (e.key === 'Enter') acceptPartial() }}
            onBlur={() => setQuery(names[player])} />
        </label>
        <datalist id="player-names">{[...names].sort((a, b) => a.localeCompare(b)).map((n) => <option key={n} value={n} />)}</datalist>
        {t.namesNote && <p id="names-note" className="note">{t.namesNote}</p>}
      </div>
      {season < caution && <p className="warning">{t.caution(seasonLabel(caution))}</p>}

      <Card title={t.field.title(seasonLabel(season))} source="updated" sub={t.field.sub(minShots)}>
        <Legend items={[
          { tone: 'above', text: t.field.count(t.above, inSeason.filter((r) => r.sig > 0).length) },
          { tone: 'neutral', text: t.field.count(t.unclearShort, inSeason.filter((r) => r.sig === 0).length) },
          { tone: 'below', text: t.field.count(t.below, inSeason.filter((r) => r.sig < 0).length) },
        ]} />
        <Scatter x={[60, maxShots]} y={[-limit, limit]}
          xTicks={Array.from({ length: Math.floor(maxShots / 400) }, (_, i) => (i + 1) * 400)} yTicks={yTicks}
          fx={(v) => v.toLocaleString()} fy={(v) => signed(v, 0)}
          xLabel={t.field.x} yLabel={t.field.y}
          ariaLabel={t.field.chart(inSeason.length)}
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
            value: t.field.points(signed(r.spoe)),
            lines: [r.name, t.field.range(signed(r.lo, 0), signed(r.hi, 0)), t.field.shots(r.shots.toLocaleString()), verdict(r)],
          }))} />
        <p className="note">{t.field.note}</p>
        <TableView summary={t.field.all(inSeason.length)}>
          <table>
            <thead><tr><th>{t.head.player}</th><th className="num">{t.head.shots}</th><th className="num">{t.head.spoe}</th><th className="num">{t.head.range}</th><th>{t.head.result}</th></tr></thead>
            <tbody>{[...inSeason].sort((a, b) => b.spoe - a.spoe).map((r) => (
              <tr key={r.player}><td>{r.name}</td><td className="num">{r.shots.toLocaleString()}</td><td className="num">{signed(r.spoe)}</td>
                <td className="num">{range(r)}</td><td>{verdict(r)}</td></tr>
            ))}</tbody>
          </table>
        </TableView>
      </Card>

      <div className="grid-2">
        <Card title={names[player]} source="updated"
          sub={current
            ? t.career.current(seasonLabel(season), signed(current.spoe), current.shots.toLocaleString(), verdict(current))
            : t.career.none(seasonLabel(season), minShots)}>
          <Legend items={[
            { tone: 'above', text: t.above }, { tone: 'neutral', text: t.unclearShort }, { tone: 'below', text: t.below },
          ]} />
          <RangeChart y={[low, high]} yTicks={careerTicks} fy={(v) => signed(v, 0)} yLabel={t.career.y}
            ariaLabel={t.career.chart(names[player])}
            points={career.map((r) => ({
              key: String(r.season), label: `’${String(r.season + 1).slice(-2)}`, y: per100(r, r.spoe),
              lo: per100(r, r.lo), hi: per100(r, r.hi), tone: tone(r), emphasis: r.season === season,
              value: t.career.per100(signed(per100(r, r.spoe))),
              lines: [t.career.total(signed(r.spoe), r.shots.toLocaleString()), verdict(r)],
            }))} />
          {career.some((r) => r.season < caution) && <p className="note">{t.career.note(String(caution).slice(-2))}</p>}
          <TableView summary={t.career.all}>
            <table>
              <thead><tr><th>{t.season}</th><th className="num">{t.head.shots}</th><th className="num">{t.head.spoe}</th><th className="num">{t.head.range}</th></tr></thead>
              <tbody>{career.map((r) => (
                <tr key={r.season}><td>{seasonLabel(r.season)}{r.season < caution && t.cautionTag}</td><td className="num">{r.shots.toLocaleString()}</td>
                  <td className="num">{signed(r.spoe)}</td><td className="num">{range(r)}</td></tr>
              ))}</tbody>
            </table>
          </TableView>
        </Card>

        <Card title={t.link.title} source="updated" sub={t.link.sub}>
          <div className="filters inner">
            <label className="slider">{t.link.slider(link.min_shots)}
              <input type="range" min={0} max={shown.tiers.length - 1} step={1} value={tier}
                aria-valuetext={t.link.sliderValue(link.min_shots)} onChange={(e) => setTier(Number(e.target.value))} />
            </label>
            <label className="check">
              <input type="checkbox" checked={recent} onChange={(e) => setRecent(e.target.checked)} />
              {t.link.recent(seasonLabel(caution))}
            </label>
          </div>
          <div className="stats tight">
            <Stat label={t.link.r} value={link.r.toFixed(2)} />
            <Stat label={t.link.pairs} value={link.n_pairs.toLocaleString()} />
            <Stat label={t.link.skill} value={pct(shown.reliability)} />
          </div>
          <RangeChart height={230} y={[0, 1]} yTicks={[0, 0.5, 1]} fy={(v) => v.toFixed(1)} yLabel={t.link.y}
            ariaLabel={t.link.chart}
            points={shown.tiers.map((x, i) => ({
              key: String(x.min_shots), label: `${x.min_shots}+`, y: x.r, lo: x.ci_lo, hi: x.ci_hi, tone: 'main' as const,
              emphasis: i === tier, value: `r = ${x.r.toFixed(3)}`,
              lines: [t.field.range(x.ci_lo.toFixed(2), x.ci_hi.toFixed(2)), t.link.nPairs(x.n_pairs.toLocaleString())],
            }))} />
          <TableView summary={text.seeNumbers}>
            <table>
              <thead><tr><th className="num">{t.link.head.min}</th><th className="num">r</th><th className="num">{t.head.range}</th><th className="num">{t.link.head.pairs}</th></tr></thead>
              <tbody>{shown.tiers.map((x) => (
                <tr key={x.min_shots}><td className="num">{x.min_shots}</td><td className="num">{x.r.toFixed(3)}</td>
                  <td className="num">{x.ci_lo.toFixed(2)}–{x.ci_hi.toFixed(2)}</td><td className="num">{x.n_pairs.toLocaleString()}</td></tr>
              ))}</tbody>
            </table>
          </TableView>
        </Card>
      </div>

      <Card title={t.carry.title(seasonsCompared[1])} source="updated"
        sub={t.carry.sub(seasonsCompared[0], seasonsCompared[1], carried.min_shots, carried.r.toFixed(2), t.to(carried.ci_lo.toFixed(2), carried.ci_hi.toFixed(2)))}>
        <div className="table-scroll fit" tabIndex={0} role="region" aria-label={t.carry.title(seasonsCompared[1])}>
          <table>
            <thead><tr><th>{t.carry.result(seasonsCompared[0])}</th><th className="num">{t.above}</th>
              <th className="num">{t.unclearShort}</th><th className="num">{t.below}</th></tr></thead>
            <tbody>{carryRows.map(([name, key]) => (
              <tr key={key}><td>{name}</td>{carryGroups.map((g, i) => <td className="num" key={i}>{g[key]}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
        <p className="note">{t.carry.note(seasonsCompared[1], minShots)}</p>
      </Card>
    </Section>
  )
}
