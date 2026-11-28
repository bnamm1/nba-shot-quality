import { useEffect, useState } from 'react'
import { SITE } from './config'
import type { Dataset } from './data'
import { loadData } from './data'
import { Luck } from './components/Luck'
import { Model } from './components/Model'
import { Overview } from './components/Overview'
import { Paper } from './components/Paper'
import { Winning } from './components/Winning'

const NAV = [['model', 'The model'], ['luck', 'Skill or luck'], ['winning', 'Winning'], ['paper', 'Inside the paper'], ['limits', 'Limits']]

export function App() {
  const [data, setData] = useState<Dataset | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadData().then(setData, (e: Error) => setError(e.message))
  }, [])

  // Sections appear only after the data loads, so jump to a linked one then.
  useEffect(() => {
    if (data && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [data])

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <nav className="nav" aria-label="Sections">
        <div className="nav-in">
          <a className="brand" href="#top">Shot Quality</a>
          <div className="nav-links">{NAV.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}</div>
        </div>
      </nav>
      <main id="main">
        {error && <p className="warning" role="alert">The results didn’t load. {error}. Try refreshing the page.</p>}
        {!data && !error && <p className="loading" role="status">Loading results…</p>}
        {data && (
          <div className="wrap">
            <Overview site={data.site} />
            <Model site={data.site} />
            <Luck data={data} />
            <Winning site={data.site} />
            <Paper data={data} />
            <section id="limits" aria-labelledby="limits-title">
              <header className="section-head">
                <p className="kicker">Limits</p>
                <h2 id="limits-title">What this can’t tell you</h2>
              </header>
              <ul className="limits">
                <li><strong>Where defenders were.</strong> Public data doesn’t include it for every season, so the model estimates how contested each shot was. Some of what looks like skill may be shot difficulty the model can’t see.</li>
                <li><strong>The exact shot clock.</strong> It’s estimated from play-by-play data. It doesn’t account for the delay before the ball is inbounded, so very early shots are undercounted.</li>
                <li><strong>Free throws.</strong> They aren’t included, so the results miss some of the value of drawing fouls.</li>
                <li><strong>Why something happened.</strong> Injuries, fatigue and lineups aren’t included. These patterns don’t prove what caused a result.</li>
                <li><strong>All of the uncertainty.</strong> The 95% ranges assume each shot is independent and the model’s estimates are right, so the true uncertainty may be larger.</li>
              </ul>
            </section>
          </div>
        )}
      </main>
      <footer className="wrap">
        <p>
          {SITE.author && <>By {SITE.author}. </>}
          Play-by-play data: <a href="https://github.com/shufinskiy/nba_data">shufinskiy/nba_data</a>.
          {SITE.repoUrl && <> Code: <a href={SITE.repoUrl}>project repository</a>.</>}
        </p>
        <p>Independent research. Not affiliated with or endorsed by the NBA.</p>
      </footer>
    </>
  )
}
