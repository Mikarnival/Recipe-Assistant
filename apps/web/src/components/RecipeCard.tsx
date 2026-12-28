import { Link } from 'react-router'
import type { RecipeSummary } from '../types/recipe'
import { useLanguage } from '../i18n'
import { themes, useTheme } from '../themes'

export function RecipeCard({ recipe, librarySearch, pending, refreshing, online, onToggleFavorite }: {
  recipe: RecipeSummary
  librarySearch: string
  pending: boolean
  refreshing: boolean
  online: boolean
  onToggleFavorite: () => void
}) {
  const locked = pending || refreshing || !online
  const { t } = useLanguage()
  const { theme } = useTheme()
  const art = themes[theme].recipeArt?.[recipe.id]

  return (
    <article className="recipe-card">
      <Link
        to={{ pathname: `/recipes/${encodeURIComponent(recipe.id)}`, search: librarySearch }}
        className="recipe-card__link"
      >
        {theme === 'pixel-kitchen' && (
          <span className="recipe-card__art" aria-hidden="true">
            {art ? <img src={art} alt="" width={24} height={24} /> : <span className="recipe-card__fallback" />}
          </span>
        )}
        <div className="recipe-card__top">
          <span className="category">{recipe.category}</span>
          <span className="recipe-card__arrow" aria-hidden="true">↗</span>
        </div>
        <h3>{recipe.title}</h3>
      </Link>
      <div className="recipe-card__bottom">
        <span>{t(recipe.servings === 1 ? '{count} serving' : '{count} servings', { count: recipe.servings })}</span>
        <button
          className="favorite-toggle"
          type="button"
          aria-label={t('Favorite {title}', { title: recipe.title })}
          aria-pressed={recipe.is_favorite}
          aria-disabled={locked || undefined}
          onClick={() => { if (!locked) onToggleFavorite() }}
        >
          {t(pending ? 'Saving…' : recipe.is_favorite ? '★ Favorite' : '☆ Favorite')}
        </button>
      </div>
    </article>
  )
}
