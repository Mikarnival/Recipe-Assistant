import { Link } from 'react-router'
import type { RecipeSummary } from '../types/recipe'

export function RecipeCard({ recipe, librarySearch, pending, refreshing, online, onToggleFavorite }: {
  recipe: RecipeSummary
  librarySearch: string
  pending: boolean
  refreshing: boolean
  online: boolean
  onToggleFavorite: () => void
}) {
  const locked = pending || refreshing || !online

  return (
    <article className="recipe-card">
      <Link
        to={{ pathname: `/recipes/${encodeURIComponent(recipe.id)}`, search: librarySearch }}
        className="recipe-card__link"
      >
        <div className="recipe-card__top">
          <span className="category">{recipe.category}</span>
          <span className="recipe-card__arrow" aria-hidden="true">↗</span>
        </div>
        <h3>{recipe.title}</h3>
      </Link>
      <div className="recipe-card__bottom">
        <span>{recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}</span>
        <button
          className="favorite-toggle"
          type="button"
          aria-label={`Favorite ${recipe.title}`}
          aria-pressed={recipe.is_favorite}
          aria-disabled={locked || undefined}
          onClick={() => { if (!locked) onToggleFavorite() }}
        >
          {pending ? 'Saving…' : recipe.is_favorite ? '★ Favorite' : '☆ Favorite'}
        </button>
      </div>
    </article>
  )
}
