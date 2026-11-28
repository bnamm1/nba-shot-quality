import type { ReactNode } from 'react'

/** Says which analysis a result comes from, so the two are never mixed up. */
export function Source({ kind }: { kind: 'paper' | 'updated' | 'league' }) {
  const text = { paper: 'Submitted paper', updated: 'Updated analysis', league: 'League averages' }[kind]
  return <span className={`source ${kind}`}>{text}</span>
}

export function Section(p: { id: string; kicker: string; title: string; answer: ReactNode; children: ReactNode }) {
  return (
    <section id={p.id} aria-labelledby={`${p.id}-title`}>
      <header className="section-head">
        <p className="kicker">{p.kicker}</p>
        <h2 id={`${p.id}-title`}>{p.title}</h2>
        <p className="answer">{p.answer}</p>
      </header>
      {p.children}
    </section>
  )
}

export function Card(p: { title: string; source?: 'paper' | 'updated' | 'league'; sub?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <article className={`card ${p.className ?? ''}`}>
      <div className="card-head">
        <h3>{p.title}</h3>
        {p.source && <Source kind={p.source} />}
      </div>
      {p.sub && <p className="sub">{p.sub}</p>}
      {p.children}
    </article>
  )
}

export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  )
}

export function Legend({ items }: { items: { tone: string; text: string }[] }) {
  return (
    <ul className="legend">
      {items.map((i) => <li key={i.text}><span className={`key ${i.tone}`} aria-hidden="true" />{i.text}</li>)}
    </ul>
  )
}
