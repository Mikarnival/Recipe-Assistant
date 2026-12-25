import { useCallback } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { getRecipe } from '../api/recipes'
import { useRecipeRequest } from '../api/use-recipe-request'
import { ErrorState, LoadingState, NotFound } from '../components/RequestState'

function RecipeDetail({ id, revision }: { id: string; revision: number }) {
  const load = useCallback((signal: AbortSignal) => getRecipe(id, signal), [id])
  const { state, retry } = useRecipeRequest(load, revision)

  if (state.status === 'loading') return <LoadingState label="Loading recipe…" />
  if (state.status === 'error') {
    if (state.error.status === 404) return <NotFound recipe />
    return <ErrorState title="Could not load recipe" message={state.error.message} retry={retry} />
  }

  const recipe = state.data
  return (
    <article>
      <header className="detail-header">
        <span className="category">{recipe.category}</span>
        <h1>{recipe.title}</h1>
        <p>
          {recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}
          {recipe.is_favorite && <span className="favorite">★ Favorite</span>}
        </p>
      </header>
      <div className="detail-grid">
        <section className="detail-panel">
          <h2>Ingredients</h2>
          {recipe.ingredients.length === 0 ? <p>No ingredients listed.</p> : (
            <ul className="ingredient-list">
              {recipe.ingredients.map(({ name, quantity, unit }, index) => (
                <li key={index}><span>{name}</span><span>{quantity} {unit}</span></li>
              ))}
            </ul>
          )}
        </section>
        <div className="detail-instructions">
          {recipe.preparation_tasks.length > 0 && (
            <section className="detail-panel">
              <h2>Preparation</h2>
              <ul>
                {recipe.preparation_tasks.map((task, index) => <li key={index}>{task}</li>)}
              </ul>
            </section>
          )}
          <section className="detail-panel">
            <h2>Cooking steps</h2>
            {recipe.steps.length === 0 ? <p>No cooking steps listed.</p> : (
              <ol>
                {recipe.steps.map(({ instruction }, index) => <li key={index}>{instruction}</li>)}
              </ol>
            )}
          </section>
        </div>
      </div>
    </article>
  )
}

export function RecipeDetailPage({ favoriteRevision }: { favoriteRevision: number }) {
  const { recipeId } = useParams()
  const { search } = useLocation()
  if (!recipeId) return <NotFound recipe />

  return (
    <>
      <Link className="back-link" to={{ pathname: '/', search }}><span aria-hidden="true">←</span> Recipe library</Link>
      <RecipeDetail key={recipeId} id={recipeId} revision={favoriteRevision} />
    </>
  )
}
