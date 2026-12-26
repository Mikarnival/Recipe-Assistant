import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { detail, summary } from './test/recipes-fixtures'

function renderAt(path = '/') {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
}

describe('recipe library', () => {
  it('renders the recipes returned by the API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([summary])))
    renderAt()

    const card = await screen.findByRole('article')
    expect(within(card).getByRole('heading', { name: summary.title })).toBeTruthy()
    expect(within(card).getByText('Main')).toBeTruthy()
    expect(within(card).getByText('2 servings')).toBeTruthy()
    expect(within(card).getByText('★ Favorite')).toBeTruthy()
    expect(within(card).getByRole('link').getAttribute('href')).toBe('/recipes/recipe-001')
  })

  it('shows loading and aborts the request when the library unmounts', () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() => new Promise(() => {}))
    vi.stubGlobal('fetch', fetch)
    const view = renderAt()

    expect(screen.getByRole('status').textContent).toBe('Loading recipes…')
    const signal = fetch.mock.calls[0][1]?.signal
    view.unmount()
    expect(signal?.aborted).toBe(true)
  })

  it('shows an empty state for an empty result', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([])))
    renderAt()

    expect(await screen.findByRole('heading', { name: 'No recipes yet' })).toBeTruthy()
    expect(screen.queryByRole('article')).toBeNull()
  })

  it('shows a network error and can retry the request', async () => {
    const fetch = vi.fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(Response.json([summary]))
    vi.stubGlobal('fetch', fetch)
    renderAt()

    expect((await screen.findByRole('alert')).textContent).toContain('Could not reach the recipe server')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: summary.title })).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('recipe detail', () => {
  it('opens a recipe and displays ingredients, preparation, and ordered steps', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json([summary]))
      .mockResolvedValueOnce(Response.json(detail))
      .mockResolvedValueOnce(Response.json([summary])))
    renderAt()

    fireEvent.click(await screen.findByRole('link', { name: new RegExp(summary.title) }))
    expect(await screen.findByRole('heading', { level: 1, name: detail.title })).toBeTruthy()
    expect(screen.getByText('Tomato')).toBeTruthy()
    expect(screen.getByText('250 g')).toBeTruthy()
    expect(screen.getByText('Slice the tomato.')).toBeTruthy()
    const steps = within(screen.getByRole('heading', { name: 'Cooking steps' }).closest('section')!)
    expect(steps.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Cook the tomato.', 'Add the eggs.',
    ])

    fireEvent.click(screen.getByRole('link', { name: 'Recipe library' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Recipe library' })).toBeTruthy()
  })

  it('shows an explicit not-found state for a missing recipe', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))
    renderAt('/recipes/missing')

    expect(await screen.findByRole('heading', { name: 'Recipe not found' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back to library' }).getAttribute('href')).toBe('/')
  })
})
