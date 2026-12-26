import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { readLibraryQuery, recipeQueryParams } from '../api/recipe-query'
import { getRecipes } from '../api/recipes'
import type { RecipeFavorites } from '../api/use-recipe-favorites'
import { useRecipeRequest } from '../api/use-recipe-request'
import kitchenBanner from '../assets/kitchen-banner.jpg'
import { LibraryFilters } from '../components/LibraryFilters'
import { RecipeCard } from '../components/RecipeCard'
import { ErrorState, LoadingState } from '../components/RequestState'
import type { RecipeSummary } from '../types/recipe'

export function RecipeLibraryPage({ favorites, online }: { favorites: RecipeFavorites; online: boolean }) {
  const [params, setParams] = useSearchParams()
  const query = useMemo(() => readLibraryQuery(params), [params])
  const load = useCallback((signal: AbortSignal) => getRecipes(signal, query), [query])
  const { state, retry, refreshing } = useRecipeRequest(load, favorites.revision)
  const [catalog, setCatalog] = useState<RecipeSummary[]>()
  const [catalogFailed, setCatalogFailed] = useState(false)
  const narrowed = Boolean(query.q || query.category || query.favorite)
  const fullResults = !narrowed && state.status === 'success' ? state.data : undefined
  const categories = (fullResults ?? catalog ?? []).map((recipe) => recipe.category)
  const librarySearch = recipeQueryParams(query).toString()

  useEffect(() => {
    if (fullResults) setCatalog(fullResults)
  }, [fullResults])

  useEffect(() => {
    if (!narrowed || catalog || !online) return
    const controller = new AbortController()
    setCatalogFailed(false)
    void getRecipes(controller.signal).then(
      (recipes) => { if (!controller.signal.aborted) setCatalog(recipes) },
      () => { if (!controller.signal.aborted) setCatalogFailed(true) },
    )
    return () => controller.abort()
  }, [narrowed, catalog, online])

  return (
    <>
      <header className="library-hero">
        <div className="library-hero__copy">
          <h1>Recipe library</h1>
          <p>Find a saved recipe and open it for ingredients, prep, and cooking steps.</p>
          <div className="editor-actions">
            <Link className="button hero-action" to={{ pathname: '/recipes/new', search: params.toString() }}>Create recipe</Link>
            <Link className="button hero-action" to="/import">Import JSON</Link>
          </div>
        </div>
        <img src={kitchenBanner} alt="" width="900" height="600" fetchPriority="high" />
      </header>

      <section className="library-collection" aria-labelledby="collection-title">
        <LibraryFilters
          query={query}
          categories={categories}
          categoriesUnavailable={narrowed && !catalog && catalogFailed}
          onApply={(next) => {
            const nextParams = recipeQueryParams(next)
            if (nextParams.toString() !== params.toString()) setParams(nextParams)
          }}
          onReset={() => { if (params.size) setParams({}) }}
        />
        {favorites.error && <p className="library-feedback" role="alert">{favorites.error}</p>}
        <div className="collection-heading">
          <h2 id="collection-title">{narrowed ? 'Matching recipes' : 'All recipes'}</h2>
          {state.status === 'success' && (
            <span role="status">
              {refreshing ? 'Refreshing recipes…' : `${state.data.length} ${state.data.length === 1 ? 'recipe' : 'recipes'}`}
            </span>
          )}
        </div>
        {state.status === 'loading' && <LoadingState label="Loading recipes…" />}
        {state.status === 'error' && (
          <ErrorState title="Could not load recipes" message={state.error.message} retry={retry} />
        )}
        {state.status === 'success' && (state.data.length === 0 ? (
          <div className="request-state">
            <h3>{narrowed ? 'No matching recipes' : 'No recipes yet'}</h3>
            <p>{narrowed ? 'Change or reset your filters to see more recipes.' : 'Recipes saved to the shared library will appear here.'}</p>
          </div>
        ) : (
          <ul className="recipe-grid" aria-busy={refreshing || undefined}>
            {state.data.map((recipe) => (
              <li key={recipe.id}>
                <RecipeCard
                  recipe={recipe}
                  librarySearch={librarySearch ? `?${librarySearch}` : ''}
                  pending={favorites.pending.has(recipe.id)}
                  refreshing={refreshing}
                  online={online}
                  onToggleFavorite={() => { void favorites.toggle(recipe) }}
                />
              </li>
            ))}
          </ul>
        ))}
      </section>
    </>
  )
}
