import type { RecipeQuery } from '../types/recipe'

export function readLibraryQuery(params: URLSearchParams): RecipeQuery {
  const sort = params.get('sort')
  return {
    q: params.get('q')?.trim() || undefined,
    category: params.get('category')?.trim() || undefined,
    favorite: params.get('favorite') === 'true' ? true : undefined,
    sort: sort === 'title_asc' || sort === 'title_desc' ? sort : undefined,
  }
}

export function recipeQueryParams(query: RecipeQuery): URLSearchParams {
  const params = new URLSearchParams()
  if (query.q?.trim()) params.set('q', query.q.trim())
  if (query.category?.trim()) params.set('category', query.category.trim())
  if (query.favorite !== undefined) params.set('favorite', String(query.favorite))
  if (query.sort) params.set('sort', query.sort)
  return params
}
