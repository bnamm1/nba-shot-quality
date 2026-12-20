import { useEffect, useState } from 'react'
import { SITE } from './config'
import type { Dataset } from './data'
import { loadData } from './data'
import { LanguageButton, useText } from './i18n'
import { Luck } from './components/Luck'
import { Model } from './components/Model'
import { Overview } from './components/Overview'
import { Paper } from './components/Paper'
import { Spain } from './components/Spain'
import { Winning } from './components/Winning'

const NAV = ['model', 'luck', 'winning', 'paper', 'spain', 'limits'] as const

export function App() {
  const t = useText()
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
      <a className="skip" href="#main">{t.nav.skip}</a>
      <nav className="nav" aria-label={t.nav.label}>
        <div className="nav-in">
          <a className="brand" href="#top">{t.nav.brand}</a>
          <div className="nav-links">{NAV.map((id) => <a key={id} href={`#${id}`}>{t.nav[id]}</a>)}</div>
          <LanguageButton />
        </div>
      </nav>
      <main id="main">
        {error && <p className="warning" role="alert">{t.loadError(error)}</p>}
        {!data && !error && <p className="loading" role="status">{t.loading}</p>}
        {data && (
          <div className="wrap">
            <Overview site={data.site} />
            <Model site={data.site} />
            <Luck data={data} />
            <Winning site={data.site} />
            <Paper data={data} />
            <Spain acb={data.acb} />
            <section id="limits" aria-labelledby="limits-title">
              <header className="section-head">
                <p className="kicker">{t.limits.kicker}</p>
                <h2 id="limits-title">{t.limits.title}</h2>
              </header>
              <ul className="limits">
                {t.limits.items.map(([title, text]) => <li key={title}><strong>{title}</strong> {text}</li>)}
              </ul>
            </section>
          </div>
        )}
      </main>
      <footer className="wrap">
        <p>
          {SITE.author && t.footer.by(SITE.author)}
          {t.footer.data} <a href="https://github.com/shufinskiy/nba_data">shufinskiy/nba_data</a>.
          {' '}{t.footer.spain} <a href="https://github.com/SkillCorner/opendata-basketball">SkillCorner Open Data</a>.
          {SITE.repoUrl && <> {t.footer.code} <a href={SITE.repoUrl}>{t.footer.repo}</a>.</>}
        </p>
        <p>{t.footer.disclaimer}</p>
      </footer>
    </>
  )
}
