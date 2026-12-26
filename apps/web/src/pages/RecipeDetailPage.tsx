import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { deleteRecipe, getManagedRecipe } from '../api/recipes'
import { useAction } from '../api/use-action'
import { useRecipeRequest } from '../api/use-recipe-request'
import { ActionError, ErrorState, LoadingState, NotFound } from '../components/RequestState'

function RecipeDetail({ id, revision }: { id: string; revision: number }) {
  const load = useCallback((signal: AbortSignal) => getManagedRecipe(id, signal), [id])
  const { state, retry } = useRecipeRequest(load, revision)
  const [confirm, setConfirm] = useState(false)
  const { busy, error, run } = useAction()
  const { search } = useLocation()
  const navigate = useNavigate()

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
        <p>
          {recipe.cuisine && <span>{recipe.cuisine}</span>}
          {recipe.dish_type && <span>{recipe.dish_type}</span>}
          {recipe.preparation_minutes !== null && <span>Prep {recipe.preparation_minutes} min</span>}
          {recipe.cooking_minutes !== null && <span>Cook {recipe.cooking_minutes} min</span>}
          {recipe.tags.length > 0 && <span>{recipe.tags.join(', ')}</span>}
        </p>
        <div className="editor-actions">
          <Link className="button button--secondary" to={{ pathname: `/recipes/${encodeURIComponent(id)}/edit`, search }}>Edit recipe</Link>
          {!confirm && <button className="button button--secondary" type="button" onClick={() => setConfirm(true)}>Delete recipe</button>}
        </div>
        {confirm && <div>
          <p>Delete this recipe from the shared library?</p>
          <div className="editor-actions">
            <button type="button" className="button" disabled={busy} onClick={() => { void run(async () => {
              await deleteRecipe(id)
              navigate({ pathname: '/', search }, { replace: true })
            }) }}>Confirm delete</button>
            <button type="button" className="button button--secondary" disabled={busy} onClick={() => setConfirm(false)}>Keep recipe</button>
          </div>
          <ActionError error={error} />
        </div>}
      </header>
      <div className="detail-grid">
        <section className="detail-panel">
          <h2>Ingredients</h2>
          {recipe.ingredients.length === 0 ? <p>No ingredients listed.</p> : (
            <ul className="ingredient-list">
              {recipe.ingredients.map(({ name, quantity, unit }, index) => (
                <li key={index}><span>{name}</span><span>{quantity === null ? 'Amount not specified' : quantity} {unit}</span></li>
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
