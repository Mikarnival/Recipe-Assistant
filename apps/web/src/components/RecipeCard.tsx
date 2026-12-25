import { Link } from 'react-router'
import type { RecipeSummary } from '../types/recipe'

export function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  return (
    <article className="recipe-card">
      <Link to={`/recipes/${encodeURIComponent(recipe.id)}`} className="recipe-card__link">
        <div className="recipe-card__top">
          <span className="category">{recipe.category}</span>
          {recipe.is_favorite && <span className="favorite">★ Favorite</span>}
        </div>
        <h3>{recipe.title}</h3>
        <div className="recipe-card__bottom">
          <span>{recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}</span>
          <span className="recipe-card__arrow" aria-hidden="true">↗</span>
        </div>
      </Link>
    </article>
  )
}
