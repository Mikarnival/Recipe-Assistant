import { getRecipes } from '../api/recipes'
import { useRecipeRequest } from '../api/use-recipe-request'
import kitchenBanner from '../assets/kitchen-banner.jpg'
import { RecipeCard } from '../components/RecipeCard'
import { ErrorState, LoadingState } from '../components/RequestState'

export function RecipeLibraryPage() {
  const { state, retry } = useRecipeRequest(getRecipes)

  return (
    <>
      <header className="library-hero">
        <div className="library-hero__copy">
          <h1>Recipe library</h1>
          <p>Find a saved recipe and open it for ingredients, prep, and cooking steps.</p>
        </div>
        <img src={kitchenBanner} alt="" width="900" height="600" fetchPriority="high" />
      </header>

      <section className="library-collection" aria-labelledby="collection-title">
        <div className="collection-heading">
          <h2 id="collection-title">All recipes</h2>
          {state.status === 'success' && (
            <span>{state.data.length} {state.data.length === 1 ? 'recipe' : 'recipes'}</span>
          )}
        </div>
        {state.status === 'loading' && <LoadingState label="Loading recipes…" />}
        {state.status === 'error' && (
          <ErrorState title="Could not load recipes" message={state.error.message} retry={retry} />
        )}
        {state.status === 'success' && (state.data.length === 0 ? (
          <div className="request-state">
            <h3>No recipes yet</h3>
            <p>Recipes saved to the shared library will appear here.</p>
          </div>
        ) : (
          <ul className="recipe-grid">
            {state.data.map((recipe) => <li key={recipe.id}><RecipeCard recipe={recipe} /></li>)}
          </ul>
        ))}
      </section>
    </>
  )
}
