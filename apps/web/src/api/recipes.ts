import type { CookingStep, Ingredient, ManagedRecipe, RecipeAmount, RecipeDetail, RecipeDraft, RecipeQuery, RecipeSummary } from '../types/recipe'
import { recipeQueryParams } from './recipe-query'

export class RecipeApiError extends Error {
  constructor(message: string, readonly status?: number, readonly issues: string[] = []) {
    super(message)
    this.name = 'RecipeApiError'
  }
}

const apiBase = (import.meta.env.VITE_API_BASE_URL?.trim() || '/api').replace(/\/+$/, '')

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isArrayOf<T>(value: unknown, isItem: (item: unknown) => item is T): value is T[] {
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

export function isRecipeAmount(value: unknown): value is RecipeAmount {
  return isIngredient(value) || (
    isRecord(value) && typeof value.name === 'string' && value.quantity === null && typeof value.unit === 'string'
  )
}

function isDraft(value: unknown): value is RecipeDraft {
  return isRecord(value)
    && typeof value.title === 'string'
    && typeof value.category === 'string'
    && typeof value.servings === 'number' && Number.isInteger(value.servings) && value.servings > 0
    && isArrayOf(value.ingredients, isRecipeAmount)
    && isArrayOf(value.preparation_tasks, (task): task is string => typeof task === 'string')
    && isArrayOf(value.steps, isStep)
    && (value.cuisine === null || typeof value.cuisine === 'string')
    && (value.dish_type === null || typeof value.dish_type === 'string')
    && (value.cuisines == null || isArrayOf(value.cuisines, (item): item is string => typeof item === 'string'))
    && (value.menu_roles == null || isArrayOf(value.menu_roles, (item): item is string => typeof item === 'string'))
    && isArrayOf(value.tags, (tag): tag is string => typeof tag === 'string')
    && (value.preparation_minutes === null || Number.isInteger(value.preparation_minutes))
    && (value.cooking_minutes === null || Number.isInteger(value.cooking_minutes))
}

function isManagedRecipe(value: unknown): value is ManagedRecipe {
  return isSummary(value) && isDraft(value)
}

export function jsonRequest(method: 'POST' | 'PUT' | 'PATCH', data: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
}

function apiError(status: number, data: unknown) {
  const detail = isRecord(data) ? data.detail : undefined
  const issues = Array.isArray(detail) ? detail.flatMap((issue) => {
    if (!isRecord(issue) || !Array.isArray(issue.loc) || typeof issue.msg !== 'string') return []
    const field = issue.loc.slice(1).map((part) => typeof part === 'number' ? String(part + 1) : String(part))
    return [`${field.length ? field.join(' › ') : 'Recipe'} · ${issue.msg}`]
  }) : []
  return new RecipeApiError(
    typeof detail === 'string' ? detail : issues.length ? 'Correct the fields listed below.' : `The recipe server returned HTTP ${status}.`,
    status,
    issues,
  )
}

export async function request<T>(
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
    throw apiError(response.status, await response.json().catch(() => undefined))
  }

  let data: unknown
  try {
    data = response.status === 204 ? undefined : await response.json()
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new RecipeApiError('The recipe server returned an unreadable response.')
  }

  if (!isExpected(data)) {
    throw new RecipeApiError('The recipe server returned an unexpected response.')
  }
  return data
}

export function getManagedRecipe(id: string, signal?: AbortSignal): Promise<ManagedRecipe> {
  return request(`/library/recipes/${encodeURIComponent(id)}`, isManagedRecipe, { signal })
}

export function getRecipeAmounts(id: string, servings: number, signal?: AbortSignal) {
  return request(`/library/recipes/${encodeURIComponent(id)}/amounts?servings=${servings}`,
    (value): value is RecipeAmount[] => isArrayOf(value, isRecipeAmount), { signal })
}

export function previewRecipe(draft: unknown): Promise<RecipeDraft> {
  return request('/library/recipe-preview', isDraft, jsonRequest('POST', draft))
}

export function saveRecipe(draft: RecipeDraft, id?: string): Promise<ManagedRecipe> {
  return request(
    id ? `/library/recipes/${encodeURIComponent(id)}` : '/library/recipes',
    isManagedRecipe,
    jsonRequest(id ? 'PUT' : 'POST', draft),
  )
}

export function deleteRecipe(id: string): Promise<void> {
  return request(`/recipes/${encodeURIComponent(id)}`, (value): value is undefined => value === undefined, { method: 'DELETE' })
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
