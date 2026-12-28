import { useEffect, useRef } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import { useRecipeFavorites } from './api/use-recipe-favorites'
import { usePendingActions } from './api/use-action'
import { NotFound } from './components/RequestState'
import { ThemeSettings } from './components/ThemeSettings'
import { MenuPage } from './pages/MenuPage'
import { RecipeDetailPage } from './pages/RecipeDetailPage'
import { RecipeEditorPage, RecipeImportPage } from './pages/RecipeEditorPage'
import { RecipeLibraryPage } from './pages/RecipeLibraryPage'
import { ShoppingPage } from './pages/ShoppingPage'
import { PwaStatus } from './pwa/PwaStatus'
import { useOnlineStatus } from './pwa/use-online-status'
import { clearLocalizedValidation, LanguageProvider, localizeValidation, useLanguage, validationField } from './i18n'
import { ThemeProvider } from './themes'

export function App() {
  return <ThemeProvider><LanguageProvider><AppContent /></LanguageProvider></ThemeProvider>
}

function AppContent() {
  const { language, setLanguage, t } = useLanguage()
  const { pathname, search } = useLocation()
  const favorites = useRecipeFavorites()
  const pendingAction = usePendingActions()
  const online = useOnlineStatus()
  const library = { pathname: '/', search }
  const previousPath = useRef(pathname)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    main.current?.querySelectorAll('[data-localized-validation]').forEach(clearLocalizedValidation)
  }, [language])

  useEffect(() => {
    document.title = language === 'zh'
      ? pathname === '/' ? '食谱库 | 食谱助手' : '食谱助手'
      : pathname === '/' ? 'Recipe Library | Recipe Assistant' : 'Recipe Assistant'
    if (pathname !== previousPath.current) {
      previousPath.current = pathname
      main.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [pathname, language])

  return (
    <>
      <a className="skip-link" href="#main-content">{t('Skip to content')}</a>
      <header className="site-header">
        <div className="site-header__inner">
          <Link className="brand" to={library}>
            <span className="brand__mark" aria-hidden="true" />
            {t('Recipe Assistant')}
          </Link>
          <nav aria-label={t('Primary')}>
            <Link to={library} aria-current={pathname === '/' ? 'page' : undefined}>{t('Library')}</Link>
            <Link to="/menus" aria-current={pathname === '/menus' ? 'page' : undefined}>{t('Menus')}</Link>
            <Link to="/shopping" aria-current={pathname === '/shopping' ? 'page' : undefined}>{t('Shopping')}</Link>
          </nav>
          <div className="language-picker" role="group" aria-label={t('Language')}>
            <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
            <button type="button" lang="zh-CN" aria-pressed={language === 'zh'} onClick={() => setLanguage('zh')}>中文</button>
          </div>
          <ThemeSettings />
        </div>
      </header>
      <main className="site-main" id="main-content" ref={main} tabIndex={-1}
        onInputCapture={(event) => clearLocalizedValidation(event.target)}
        onInvalidCapture={(event) => {
          const field = validationField(event.target)
          if (language === 'zh' && field) localizeValidation(field, t)
        }}>
        <PwaStatus online={online} saving={favorites.pending.size > 0 || pendingAction} />
        <Routes>
          <Route path="/" element={<RecipeLibraryPage favorites={favorites} online={online} />} />
          <Route path="/recipes/:recipeId" element={<RecipeDetailPage favoriteRevision={favorites.revision} />} />
          <Route path="/recipes/new" element={<RecipeEditorPage />} />
          <Route path="/recipes/:recipeId/edit" element={<RecipeEditorPage />} />
          <Route path="/import" element={<RecipeImportPage />} />
          <Route path="/menus" element={<MenuPage />} />
          <Route path="/shopping" element={<ShoppingPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}
