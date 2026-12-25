import type { CookingStep, Ingredient, RecipeDetail, RecipeQuery, RecipeSummary } from '../types/recipe'
import { recipeQueryParams } from './recipe-query'

export class RecipeApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
    this.name = 'RecipeApiError'
  }
}

const apiBase = (import.meta.env.VITE_API_BASE_URL?.trim() || '/api').replace(/\/+$/, '')

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isArrayOf<T>(value: unknown, isItem: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(isItem)
}

function isSummary(value: unknown): value is RecipeSummary {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.title === 'string'
    && typeof value.category === 'string'
    && typeof value.servings === 'number'
    && Number.isInteger(value.servings)
    && typeof value.is_favorite === 'boolean'
}

function isIngredient(value: unknown): value is Ingredient {
  return isRecord(value)
    && typeof value.name === 'string'
    && typeof value.quantity === 'number'
    && Number.isFinite(value.quantity)
    && value.quantity > 0
    && typeof value.unit === 'string'
}

function isStep(value: unknown): value is CookingStep {
  return isRecord(value) && typeof value.instruction === 'string'
}

function isDetail(value: unknown): value is RecipeDetail {
  return isRecord(value)
    && isArrayOf(value.ingredients, isIngredient)
    && isArrayOf(value.preparation_tasks, (task): task is string => typeof task === 'string')
    && isArrayOf(value.steps, isStep)
    && isSummary(value)
    && value.servings > 0
}

async function request<T>(
  path: string,
  isExpected: (value: unknown) => value is T,
  options: RequestInit = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...options,
      headers: { Accept: 'application/json', ...options.headers },
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    if (!navigator.onLine) throw new RecipeApiError('You’re offline. Reconnect to load recipe data.')
    throw new RecipeApiError('Could not reach the recipe server. Check that the backend is running.')
  }

  if (!response.ok) {
    throw new RecipeApiError(`The recipe server returned HTTP ${response.status}.`, response.status)
  }

  let data: unknown
  try {
    data = await response.json()
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new RecipeApiError('The recipe server returned an unreadable response.')
  }

  if (!isExpected(data)) {
    throw new RecipeApiError('The recipe server returned an unexpected response.')
  }
  return data
}

export function getRecipes(signal?: AbortSignal, query: RecipeQuery = {}): Promise<RecipeSummary[]> {
  const params = recipeQueryParams(query).toString()
  return request(
    params ? `/recipes?${params}` : '/recipes',
    (value): value is RecipeSummary[] => isArrayOf(value, isSummary),
    { signal },
  )
}

export function getRecipe(id: string, signal?: AbortSignal): Promise<RecipeDetail> {
  return request(`/recipes/${encodeURIComponent(id)}`, isDetail, { signal })
}

export function updateFavorite(id: string, isFavorite: boolean): Promise<RecipeSummary> {
  return request(
    `/recipes/${encodeURIComponent(id)}/favorite`,
    (value): value is RecipeSummary => isSummary(value) && value.id === id,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_favorite: isFavorite }),
    },
  )
}
