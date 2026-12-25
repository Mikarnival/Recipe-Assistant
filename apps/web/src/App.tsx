import { useEffect, useRef } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import { NotFound } from './components/RequestState'
import { RecipeDetailPage } from './pages/RecipeDetailPage'
import { RecipeLibraryPage } from './pages/RecipeLibraryPage'

export function App() {
  const { pathname } = useLocation()
  const previousPath = useRef(pathname)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    document.title = pathname === '/' ? 'Recipe Library | Recipe Assistant' : 'Recipe Assistant'
    if (pathname !== previousPath.current) {
      previousPath.current = pathname
      main.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [pathname])

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="site-header__inner">
          <Link className="brand" to="/">
            <span className="brand__mark" aria-hidden="true" />
            Recipe Assistant
          </Link>
          <nav aria-label="Primary">
            <Link to="/" aria-current={pathname === '/' ? 'page' : undefined}>Library</Link>
          </nav>
        </div>
      </header>
      <main className="site-main" id="main-content" ref={main} tabIndex={-1}>
        <Routes>
          <Route path="/" element={<RecipeLibraryPage />} />
          <Route path="/recipes/:recipeId" element={<RecipeDetailPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}
