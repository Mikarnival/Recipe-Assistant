import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { deleteRecipe, getManagedRecipe, getRecipeAmounts } from '../api/recipes'
import { useAction } from '../api/use-action'
import { useRecipeRequest } from '../api/use-recipe-request'
import { ActionError, ErrorState, LoadingState, NotFound } from '../components/RequestState'
import { classification, useLanguage } from '../i18n'
import { IngredientAmounts } from '../components/IngredientAmounts'
import type { ManagedRecipe } from '../types/recipe'

function DetailAmounts({ recipe }: { recipe: ManagedRecipe }) {
  const { t } = useLanguage()
  const [servings, setServings] = useState(String(recipe.servings))
  const [scaled, setScaled] = useState<{ servings: number; amounts: ManagedRecipe['ingredients'] }>()
  const { busy, error, run } = useAction()
  return (
    <section className="detail-panel">
      <h2>{t('Ingredients')}</h2>
      <form className="editor editor-row" onSubmit={(event) => {
        event.preventDefault()
        const count = Number(servings)
        if (count === recipe.servings) setScaled(undefined)
        else void run(async () => setScaled({ servings: count, amounts: await getRecipeAmounts(recipe.id, count) }))
      }}>
        <label>{t('Recipe servings')}<input type="number" min={1} max={10000} required value={servings}
          disabled={busy} onChange={(event) => setServings(event.target.value)} /></label>
        <button type="submit" className="button button--secondary" disabled={busy}>{t('Update servings')}</button>
      </form>
      <ActionError error={error} />
      {scaled && <p role="status">{t(scaled.servings === 1 ? '{count} serving' : '{count} servings', { count: scaled.servings })}</p>}
      <IngredientAmounts amounts={scaled?.amounts ?? recipe.ingredients} />
    </section>
  )
}

function RecipeDetail({ id, revision }: { id: string; revision: number }) {
  const { t } = useLanguage()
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
          {t(recipe.servings === 1 ? '{count} serving' : '{count} servings', { count: recipe.servings })}
          {recipe.is_favorite && <span className="favorite">{t('★ Favorite')}</span>}
        </p>
        <p>
          {(recipe.cuisines ?? (recipe.cuisine ? [recipe.cuisine] : [])).map((value) => <span key={`cuisine-${value}`}>{classification(value, t)}</span>)}
          {(recipe.menu_roles ?? (recipe.dish_type ? [recipe.dish_type] : [])).map((value) => <span key={`role-${value}`}>{classification(value, t)}</span>)}
          {recipe.preparation_minutes !== null && <span>{t('Prep {count} min', { count: recipe.preparation_minutes })}</span>}
          {recipe.cooking_minutes !== null && <span>{t('Cook {count} min', { count: recipe.cooking_minutes })}</span>}
          {recipe.tags.length > 0 && <span>{recipe.tags.join(', ')}</span>}
        </p>
        <div className="editor-actions">
          <Link className="button button--secondary" to={{ pathname: `/recipes/${encodeURIComponent(id)}/edit`, search }}>{t('Edit recipe')}</Link>
          {!confirm && <button className="button button--secondary" type="button" onClick={() => setConfirm(true)}>{t('Delete recipe')}</button>}
        </div>
        {confirm && <div>
          <p>{t('Delete this recipe from the shared library?')}</p>
          <div className="editor-actions">
            <button type="button" className="button" disabled={busy} onClick={() => { void run(async () => {
              await deleteRecipe(id)
              navigate({ pathname: '/', search }, { replace: true })
            }) }}>{t('Confirm delete')}</button>
            <button type="button" className="button button--secondary" disabled={busy} onClick={() => setConfirm(false)}>{t('Keep recipe')}</button>
          </div>
          <ActionError error={error} />
        </div>}
      </header>
      <div className="detail-grid">
        <DetailAmounts recipe={recipe} />
        <div className="detail-instructions">
          {recipe.preparation_tasks.length > 0 && (
            <section className="detail-panel">
              <h2>{t('Preparation')}</h2>
              <ul>
                {recipe.preparation_tasks.map((task, index) => <li key={index}>{task}</li>)}
              </ul>
            </section>
          )}
          <section className="detail-panel">
            <h2>{t('Cooking steps')}</h2>
            {recipe.steps.length === 0 ? <p>{t('No cooking steps listed.')}</p> : (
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
  const { t } = useLanguage()
  const { recipeId } = useParams()
  const { search } = useLocation()
  if (!recipeId) return <NotFound recipe />

  return (
    <>
      <Link className="back-link" to={{ pathname: '/', search }}><span aria-hidden="true">←</span> {t('Recipe library')}</Link>
      <RecipeDetail key={recipeId} id={recipeId} revision={favoriteRevision} />
    </>
  )
}
