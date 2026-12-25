import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { detail, summary } from '../test/recipes-fixtures'

const soup = { ...summary, id: 'recipe-002', title: 'Broccoli Soup', category: 'Soup', is_favorite: false }
const all = [summary, soup]

function renderLibrary(route = '/') {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  return render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>)
}

function applyFilters() {
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
}

function favoriteButton(title: string) {
  return screen.getByRole('button', { name: `Favorite ${title}` })
}

describe('library filters', () => {
  it('sends a title search and resets an empty result to the complete library', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json(all))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json(all))
    vi.stubGlobal('fetch', fetch)
    renderLibrary()
    await screen.findByRole('heading', { name: soup.title })

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '  absent title  ' } })
    applyFilters()
    expect(await screen.findByRole('heading', { name: 'No matching recipes' })).toBeTruthy()
    expect(fetch.mock.calls[1][0]).toMatch(/\/recipes\?q=absent\+title$/)

    fireEvent.reset(screen.getByRole('form', { name: 'Recipe filters' }))
    expect(await screen.findByRole('heading', { name: soup.title })).toBeTruthy()
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('')
    expect(fetch.mock.calls[2][0]).toMatch(/\/recipes$/)
  })

  it('combines category and title sort using the order returned by FastAPI', async () => {
    const mainDish = { ...summary, id: 'recipe-003', title: 'Eggplant' }
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json([summary, soup, mainDish]))
      .mockResolvedValueOnce(Response.json([mainDish, summary]))
    vi.stubGlobal('fetch', fetch)
    renderLibrary()
    await screen.findByRole('heading', { name: soup.title })

    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Main' } })
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'title_asc' } })
    applyFilters()

    await screen.findByRole('heading', { name: mainDish.title })
    expect(fetch.mock.calls[1][0]).toMatch(/\/recipes\?category=Main&sort=title_asc$/)
    expect(screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)).toEqual([
      mainDish.title, summary.title,
    ])
    expect(screen.queryByRole('heading', { name: soup.title })).toBeNull()
    expect(screen.getByRole('option', { name: 'Soup' })).toBeTruthy()
  })

  it('keeps all applied filters when opening a recipe and returning to the library', async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url.includes(`/recipes/${summary.id}`)) return Response.json(detail)
      return Response.json(url.includes('?') ? [summary] : all)
    })
    vi.stubGlobal('fetch', fetch)
    renderLibrary()
    await screen.findByRole('heading', { name: soup.title })

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'tomato' } })
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Main' } })
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'title_desc' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Favorite recipes only' }))
    applyFilters()

    const params = '?q=tomato&category=Main&favorite=true&sort=title_desc'
    const link = await screen.findByRole('link', { name: new RegExp(summary.title) })
    expect(link.getAttribute('href')).toBe(`/recipes/${summary.id}${params}`)
    fireEvent.click(link)
    await screen.findByRole('heading', { level: 1, name: summary.title })
    fireEvent.click(screen.getByRole('link', { name: 'Recipe library' }))
    await screen.findByRole('heading', { name: 'Matching recipes' })

    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('tomato')
    expect((screen.getByLabelText('Category') as HTMLSelectElement).value).toBe('Main')
    expect((screen.getByLabelText('Sort by') as HTMLSelectElement).value).toBe('title_desc')
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true)
    await waitFor(() => {
      expect(fetch.mock.calls.filter(([url]) => url.endsWith(`/recipes${params}`))).toHaveLength(2)
    })
  })

  it('aborts an overlapping search and ignores a late result even if fetch resolves', async () => {
    let finishOld!: (response: Response) => void
    const fetch = vi.fn<typeof globalThis.fetch>((url) => {
      if (String(url).endsWith('?q=first')) {
        return new Promise((resolve) => { finishOld = resolve })
      }
      return Promise.resolve(Response.json(String(url).endsWith('?q=second') ? [soup] : all))
    })
    vi.stubGlobal('fetch', fetch)
    renderLibrary()
    await screen.findByRole('heading', { name: soup.title })

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'first' } })
    applyFilters()
    const oldSignal = fetch.mock.calls[1][1]?.signal
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'second' } })
    applyFilters()

    expect(oldSignal?.aborted).toBe(true)
    await screen.findByRole('heading', { name: soup.title })
    await act(async () => finishOld(Response.json([summary])))
    expect(screen.queryByRole('heading', { name: summary.title })).toBeNull()
  })
})

describe('library favorites', () => {
  it('adds and removes favorites and locks the card while the update is pending', async () => {
    let favorite = false
    let finishFirst!: () => void
    const fetch = vi.fn<typeof globalThis.fetch>((_, options) => {
      if (options?.method !== 'PUT') return Promise.resolve(Response.json([{ ...soup, is_favorite: favorite }]))
      const { is_favorite } = JSON.parse(String(options.body))
      if (is_favorite) {
        return new Promise((resolve) => {
          finishFirst = () => {
            favorite = true
            resolve(Response.json({ ...soup, is_favorite: favorite }))
          }
        })
      }
      favorite = false
      return Promise.resolve(Response.json({ ...soup, is_favorite: favorite }))
    })
    vi.stubGlobal('fetch', fetch)
    renderLibrary()
    await screen.findByRole('heading', { name: soup.title })

    const button = favoriteButton(soup.title)
    fireEvent.click(button)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(button)
    expect(fetch.mock.calls.filter(([, options]) => options?.method === 'PUT')).toHaveLength(1)
    expect(fetch.mock.calls[1][0]).toMatch(/\/recipes\/recipe-002\/favorite$/)
    expect(fetch.mock.calls[1][1]?.body).toBe('{"is_favorite":true}')

    finishFirst()
    await waitFor(() => expect(button.getAttribute('aria-pressed')).toBe('true'))
    fireEvent.click(button)
    await waitFor(() => expect(button.getAttribute('aria-pressed')).toBe('false'))
    expect(fetch.mock.calls.filter(([, options]) => options?.method === 'PUT').map(([, options]) => options?.body))
      .toEqual(['{"is_favorite":true}', '{"is_favorite":false}'])
  })

  it('refreshes favorite-only results after removing the last favorite', async () => {
    let favorite = true
    const fetch = vi.fn<typeof globalThis.fetch>((url, options) => {
      if (options?.method === 'PUT') {
        favorite = false
        return Promise.resolve(Response.json({ ...summary, is_favorite: false }))
      }
      if (String(url).includes('favorite=true')) return Promise.resolve(Response.json(favorite ? [summary] : []))
      return Promise.resolve(Response.json(all))
    })
    vi.stubGlobal('fetch', fetch)
    renderLibrary('/?favorite=true')
    await screen.findByRole('heading', { name: summary.title })
    fireEvent.click(favoriteButton(summary.title))

    expect(await screen.findByRole('heading', { name: 'No matching recipes' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: summary.title })).toBeNull()
    expect(String(fetch.mock.calls.at(-1)?.[0])).toMatch(/\/recipes\?favorite=true$/)
  })

  it('refreshes the detail when an in-flight favorite write finishes after navigation', async () => {
    let favorite = false
    let finishWrite!: () => void
    const fetch = vi.fn<typeof globalThis.fetch>((url, options) => {
      if (options?.method === 'PUT') {
        return new Promise((resolve) => {
          finishWrite = () => {
            favorite = true
            resolve(Response.json({ ...soup, is_favorite: favorite }))
          }
        })
      }
      if (String(url).endsWith('/recipes')) return Promise.resolve(Response.json([{ ...soup, is_favorite: favorite }]))
      return Promise.resolve(Response.json({ ...detail, ...soup, is_favorite: favorite }))
    })
    vi.stubGlobal('fetch', fetch)
    renderLibrary()
    await screen.findByRole('heading', { name: soup.title })

    fireEvent.click(favoriteButton(soup.title))
    fireEvent.click(screen.getByRole('link', { name: new RegExp(soup.title) }))
    await screen.findByRole('heading', { level: 1, name: soup.title })
    expect(screen.queryByText('★ Favorite')).toBeNull()

    await act(async () => finishWrite())
    expect(await screen.findByText('★ Favorite')).toBeTruthy()
  })

  it('reports a failed write and refreshes the unchanged favorite state', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>((_, options) => Promise.resolve(
      options?.method === 'PUT' ? new Response(null, { status: 503 }) : Response.json([soup]),
    ))
    vi.stubGlobal('fetch', fetch)
    renderLibrary()
    await screen.findByRole('heading', { name: soup.title })
    const button = favoriteButton(soup.title)

    fireEvent.click(button)
    expect((await screen.findByRole('alert')).textContent).toContain(`Could not update favorites for “${soup.title}”`)
    await waitFor(() => expect(button.hasAttribute('aria-disabled')).toBe(false))
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(fetch).toHaveBeenCalledTimes(3)
  })
})
