import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts ship with the site, so visitors never contact a font service.
import '@fontsource-variable/nunito-sans'
import '@fontsource/kalam/400.css'
import '@fontsource/kalam/700.css'
import '@fontsource/permanent-marker/400.css'
import { App } from './App'
import { LanguageProvider } from './i18n'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>,
)
