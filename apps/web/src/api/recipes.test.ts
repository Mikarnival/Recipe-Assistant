import { describe, expect, it, vi } from 'vitest'
import { detail, summary } from '../test/recipes-fixtures'
import { getRecipe, getRecipes, RecipeApiError } from './recipes'

describe('recipe API', () => {
  it('retrieves summaries from the configured API prefix and forwards cancellation', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json([summary]))
    vi.stubGlobal('fetch', fetch)
    const signal = new AbortController().signal

    await expect(getRecipes(signal)).resolves.toEqual([summary])
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/recipes$/),
      { signal, headers: { Accept: 'application/json' } },
    )
  })

  it('encodes the recipe ID and reads the detail contract', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json(detail))
    vi.stubGlobal('fetch', fetch)

    await expect(getRecipe('dish #1')).resolves.toEqual(detail)
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/recipes\/dish%20%231$/), expect.any(Object))
  })

  it('preserves the HTTP status for missing recipes', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ detail: 'Recipe not found' }, { status: 404 })))
    await expect(getRecipe('missing')).rejects.toMatchObject({ name: 'RecipeApiError', status: 404 })
  })

  it('reports server failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))
    await expect(getRecipes()).rejects.toMatchObject({ status: 503 })
  })

  it('reports network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(getRecipes()).rejects.toThrow('Could not reach the recipe server')
  })

  it('keeps canceled requests separate from network errors', async () => {
    const controller = new AbortController()
    controller.abort()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(controller.signal.reason))
    await expect(getRecipes(controller.signal)).rejects.toBe(controller.signal.reason)
  })

  it('rejects invalid JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html></html>')))
    await expect(getRecipes()).rejects.toThrow('unreadable response')
  })

  it('rejects wrong list field types', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([{ ...summary, servings: '2' }])))
    await expect(getRecipes()).rejects.toThrow(RecipeApiError)
  })

  it('rejects malformed detail children', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ...detail, steps: ['Cook the tomato.'] })))
    await expect(getRecipe(detail.id)).rejects.toThrow('unexpected response')
  })
})
