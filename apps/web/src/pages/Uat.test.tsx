import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '../App'
import { detail, summary } from '../test/recipes-fixtures'

function open(path: string) {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
}

afterEach(() => {
  localStorage.removeItem('recipe-assistant-language')
})

it('switches language, persists the preference, and leaves recipe text unchanged', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([summary])))
  const view = open('/')
  await screen.findByText(summary.title)
  fireEvent.click(screen.getByRole('button', { name: '中文' }))
  expect(screen.getByRole('heading', { name: '食谱库' })).toBeTruthy()
  expect(screen.getByRole('button', { name: '应用筛选' })).toBeTruthy()
  expect(screen.getByText(summary.title)).toBeTruthy()
  expect(document.documentElement.lang).toBe('zh-CN')
  expect(localStorage.getItem('recipe-assistant-language')).toBe('zh')
  view.unmount()
  open('/')
  expect(screen.getByRole('heading', { name: '食谱库' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'EN' }))
  expect(screen.getByRole('heading', { name: 'Recipe library' })).toBeTruthy()
})

it('updates recipe amounts using a fresh server scaling request', async () => {
  const fetch = vi.fn(async (url: string) => {
    if (url.includes('/amounts')) return Response.json([{ ...detail.ingredients[0], quantity: 750 }])
    return Response.json(detail)
  })
  vi.stubGlobal('fetch', fetch)
  open('/recipes/recipe-001')
  await screen.findByText('250 g')
  fireEvent.change(screen.getByLabelText('Recipe servings'), { target: { value: '6' } })
  fireEvent.click(screen.getByRole('button', { name: 'Update servings' }))
  expect(await screen.findByText('750 g')).toBeTruthy()
  expect(fetch.mock.calls.some(([url]) => url.endsWith('/amounts?servings=6'))).toBe(true)
  fireEvent.change(screen.getByLabelText('Recipe servings'), { target: { value: '2' } })
  fireEvent.click(screen.getByRole('button', { name: 'Update servings' }))
  expect(screen.getByText('250 g')).toBeTruthy()
})

const shopping = {
  day: '2026-12-29', version: 'v1', items: [
    { id: 'flour', name: 'Flour', unit: 'g', quantity: 50, status: 'needed', group: 'Baking' },
    { id: 'salt', name: 'Salt', unit: '', quantity: null, status: 'available' },
    { id: 'teas', name: 'Tea', unit: 'piece', quantity: 1, status: 'purchased' },
  ],
}

it('shows readable rows, filters remaining items, and falls back to copying only remaining items', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    Response.json(url.endsWith('/reconciliation') ? null : url.endsWith('/shopping') ? [] : shopping)))
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { onLine: true, share: vi.fn().mockRejectedValue(new Error('Unavailable')), clipboard: { writeText } })
  open('/shopping?day=2026-12-29')
  await screen.findByText('Flour')
  expect(screen.queryByLabelText('Item 1')).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show remaining only' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Group items' }))
  expect(screen.getByRole('heading', { name: 'Baking' })).toBeTruthy()
  expect(screen.queryByText('Tea')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Share Shopping List' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(
    'Remaining shopping items for 2026-12-29\n- Flour — 50 g',
  ))
})

it('shows a reconciliation preview and sends both versions on explicit acceptance', async () => {
  const proposed = [...shopping.items, { ...shopping.items[0], id: 'extra', quantity: 10 }]
  let applied = false
  const fetch = vi.fn(async (url: string, options?: RequestInit) => {
    if (url.endsWith('/reconciliation')) {
      if (options?.method === 'POST') {
        applied = true
        return Response.json({ ...shopping, items: proposed, version: 'v2' })
      }
      return Response.json(applied ? null : {
        version: 'v1', menu_version: 'menu-2', previous: [], requirements: [], proposed, legacy: false,
      })
    }
    return Response.json(url.endsWith('/shopping') ? ['2026-12-29'] : shopping)
  })
  vi.stubGlobal('fetch', fetch)
  open('/shopping?day=2026-12-29')
  await screen.findByRole('heading', { name: 'Proposed shopping list' })
  expect(applied).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Apply reconciliation' }))
  expect(await screen.findByText('Shopping list saved.')).toBeTruthy()
  expect(fetch.mock.calls.find(([, options]) => options?.method === 'POST')?.[1]?.body)
    .toBe('{"version":"v1","menu_version":"menu-2"}')
})
