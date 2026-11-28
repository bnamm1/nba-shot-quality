export interface Zone { key: string; name: string; value: number; fg: number; pps: number; share: number }

export interface Team {
  code: string; name: string
  expWins: number; wins: number; fgWins: number
  expFor: number; expAgainst: number
  offPps: number; defPps: number
  ownSpoe: number; oppSpoe: number
  offTotalRank: number; offPpsRank: number; defTotalRank: number; defPpsRank: number
}

export interface Tier { min_shots: number; n_pairs: number; n_players: number; r: number; ci_lo: number; ci_hi: number }

export interface LuckSummary {
  n_player_seasons: number; n_players: number
  above: number; below: number; not_distinguishable: number
  reliability: number; tiers: Tier[]
}

export interface SiteData {
  coverage: { matched: number; latest: number }
  model: {
    auc: number; accuracy: number; alwaysMiss: number; testShots: number
    calibrationMae: number; calibration: [number, number][]
    ladder: { name: string; auc: number }[]
    models: { name: string; auc: number }[]
    yearToYear: { fold: string; auc: number }[]
  }
  zones: Zone[]
  teams: Team[]
  teamFit: { r: number; r2: number; mae: number }
  updated: {
    method: { n_inputs: number; n_folds: number; min_shots: number; n_shots: number; caution_before: number }
    all: LuckSummary
    from_2017: LuckSummary
  }
  paperLuck: { n: number; reliability: number; notDistinguishable: number; tiers: { min: number; r: number }[] }
  gap: { n_players: number; steps: { key: string; mean_abs_change: number }[]; total_mean_abs_change: number }
  labelDrift: { season: string; share: number; fg: number }[]
}

/** One player in one season. `spoe` is the updated, same-season result. */
export interface PlayerSeason {
  player: number; name: string; season: number; shots: number
  actual: number; expected: number; spoe: number; lo: number; hi: number
  sig: -1 | 0 | 1
  paper: number | null
  twelve: number | null
}

export interface Dataset { site: SiteData; names: string[]; rows: PlayerSeason[] }

type RawRow = [number, number, number, number, number, number, number, number, -1 | 0 | 1, number | null, number | null]

async function getJson<T>(file: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${file}`)
  if (!res.ok) throw new Error(`Could not load ${file} (${res.status})`)
  return res.json() as Promise<T>
}

/** Two players can share a name; add the first season so each label is unique. */
function uniqueNames(names: string[], rows: RawRow[]): string[] {
  const count = new Map<string, number>()
  names.forEach((n) => count.set(n, (count.get(n) ?? 0) + 1))
  const first = new Map<number, number>()
  rows.forEach(([p, season]) => first.set(p, Math.min(first.get(p) ?? Infinity, season)))
  return names.map((n, i) => (count.get(n)! > 1 ? `${n} (from ${seasonLabel(first.get(i)!)})` : n))
}

export async function loadData(): Promise<Dataset> {
  const [site, raw] = await Promise.all([
    getJson<SiteData>('site.json'),
    getJson<{ players: string[]; rows: RawRow[] }>('players.json'),
  ])
  const names = uniqueNames(raw.players, raw.rows)
  const rows = raw.rows.map(
    ([player, season, shots, actual, expected, spoe, lo, hi, sig, paper, twelve]) => ({
      player, name: names[player], season, shots, actual, expected, spoe, lo, hi, sig, paper, twelve,
    }),
  )
  site.labelDrift.forEach((d) => { d.season = d.season.replace('-', '–') })
  return { site, names, rows }
}

export const seasonLabel = (y: number) => `${y}–${String(y + 1).slice(-2)}`

/** Lowercase without accents, so “jokic” finds “Jokić”. */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()

export function signed(v: number, digits = 1): string {
  const text = Math.abs(v).toFixed(digits)
  if (Number(text) === 0) return text
  return (v > 0 ? '+' : '−') + text
}

export const pct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`

export function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return n + (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
}
