import { createContext, useContext, useLayoutEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { en } from './en'
import type { Messages } from './en'
import { ko } from './ko'

export type Lang = 'en' | 'ko'

const MESSAGES: Record<Lang, Messages> = { en, ko }
const SAVED = 'shot-quality-lang'
const isLang = (v: string | null): v is Lang => v === 'en' || v === 'ko'

/** A link's ?lang= comes first, then the visitor's last choice, then their browser's language. */
function firstLanguage(): Lang {
  const linked = new URLSearchParams(location.search).get('lang')
  if (isLang(linked)) return linked
  try {
    const saved = localStorage.getItem(SAVED)
    if (isLang(saved)) return saved
  } catch { /* Storage can be blocked. The site still works without it. */ }
  return navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en'
}

const LanguageContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void }>({ lang: 'en', setLang: () => {} })

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setState] = useState(firstLanguage)

  // Set before the first paint, so Korean never flashes in the English fonts.
  useLayoutEffect(() => {
    document.documentElement.lang = lang
    document.title = MESSAGES[lang].pageTitle
    // Korean handwriting, loaded only for Korean. Keep 700.css: it's split into small files, and
    // browsers load only the ones they need. korean-700.css is one file of about 480 KB. If it
    // can't load, the headings use a standard font.
    if (lang === 'ko') import('@fontsource/gaegu/700.css').catch(() => {})
  }, [lang])

  const setLang = (next: Lang) => {
    setState(next)
    try { localStorage.setItem(SAVED, next) } catch { /* See above. */ }
    // Keep the address in step, so a copied link opens in the same language.
    const url = new URL(location.href)
    url.searchParams.set('lang', next)
    history.replaceState(history.state, '', url)
  }

  return <LanguageContext.Provider value={{ lang, setLang }}>{children}</LanguageContext.Provider>
}

/** The site's text in the current language. */
export const useText = () => MESSAGES[useContext(LanguageContext).lang]

/** Shows the language you can switch to, written in that language. */
export function LanguageButton() {
  const { lang, setLang } = useContext(LanguageContext)
  const next = lang === 'en' ? 'ko' : 'en'
  return (
    <button type="button" className="lang" lang={next} onClick={() => setLang(next)}
      aria-label={next === 'ko' ? '한국어로 보기' : 'View in English'}>
      {next === 'ko' ? '한국어' : 'English'}
    </button>
  )
}
