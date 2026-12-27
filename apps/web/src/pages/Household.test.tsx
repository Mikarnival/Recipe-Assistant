import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { App } from '../App'
import { detail } from '../test/recipes-fixtures'

const day = '2026-12-27'
const notFound = () => Response.json({ detail: 'Not found' }, { status: 404 })

function openPage(route: string) {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>)
}

it('shows import field errors and requires an explicit reviewed save', async () => {
  const { id, is_favorite, ...draft } = detail
  let title = draft.title
  const fetch = vi.fn(async (url: string, options?: RequestInit) => {
    if (url.endsWith('recipe-preview')) {
      if (JSON.parse(String(options?.body)).servings === 0) {
        return Response.json({ detail: [{ loc: ['body', 'servings'], msg: 'Must be positive' }] }, { status: 422 })
      }
      return Response.json(draft)
    }
    if (options?.method === 'POST') title = JSON.parse(String(options.body)).title
    return Response.json({ ...draft, title, id, is_favorite })
  })
  vi.stubGlobal('fetch', fetch)
  openPage('/import')
  fireEvent.change(screen.getByLabelText('Recipe JSON', { exact: true }), { target: { value: '{"servings":0}' } })
  fireEvent.click(screen.getByRole('button', { name: 'Review recipe' }))
  expect((await screen.findByRole('alert')).textContent).toContain('servings · Must be positive')
  fireEvent.change(screen.getByLabelText('Recipe JSON', { exact: true }), { target: { value: JSON.stringify(draft) } })
  fireEvent.click(screen.getByRole('button', { name: 'Review recipe' }))
  await screen.findByRole('heading', { name: 'Review and save' })
  expect(fetch.mock.calls.filter(([url]) => url.endsWith('/library/recipes'))).toHaveLength(0)
  fireEvent.change(screen.getByLabelText('Title', { exact: true }), { target: { value: 'Reviewed dish' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save recipe' }))
  expect(await screen.findByRole('heading', { name: 'Reviewed dish' })).toBeTruthy()
})

it('generates a daily menu with the submitted rules and replaces a single dish', async () => {
  let menu = { day, version: 'v1', dishes: [{
    recipe_id: detail.id, title: detail.title, dish_type: 'Vegetable',
    servings: 3, recipe_servings: 2, ingredients: detail.ingredients,
  }] }
  let created = false
  const fetch = vi.fn(async (url: string, options?: RequestInit) => {
    if (url.endsWith('/menus')) return Response.json(created ? [day] : [])
    if (url.endsWith('/requirements')) return Response.json({ requirements: [], dishes: [[]] })
    if (url.endsWith('/replacement')) {
      expect(JSON.parse(String(options?.body))).toEqual({ version: 'v1' })
      menu = { ...menu, version: 'v2', dishes: [{ ...menu.dishes[0], title: 'Broccoli' }] }
    } else if (options?.method === 'POST') {
      expect(JSON.parse(String(options.body))).toEqual({ slots: [{ dish_type: 'Vegetable', servings: 3 }] })
      created = true
    }
    return created ? Response.json(menu) : notFound()
  })
  vi.stubGlobal('fetch', fetch)
  openPage(`/menus?day=${day}`)
  await screen.findByRole('heading', { name: 'Generate a menu' })
  fireEvent.change(screen.getByLabelText('Menu role 1'), { target: { value: 'custom' } })
  fireEvent.change(screen.getByLabelText('Custom menu role 1'), { target: { value: 'Vegetable' } })
  fireEvent.change(screen.getByLabelText('Servings 1'), { target: { value: '3' } })
  fireEvent.click(screen.getByRole('button', { name: 'Generate menu' }))
  fireEvent.click(await screen.findByRole('button', { name: `Replace ${detail.title}` }))
  expect(await screen.findByRole('heading', { name: 'Broccoli' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Shopping list' }).getAttribute('href')).toBe(`/shopping?day=${day}`)
})

it('saves shopping status and manual items and copies readable text', async () => {
  const shopping = { day, version: 'initial', items: [{ id: 'one', name: 'Flour', unit: 'g', quantity: 300, status: 'needed' }] }
  const fetch = vi.fn(async (url: string, options?: RequestInit) => {
    if (url.endsWith('/shopping')) return Response.json([day])
    if (url.endsWith('/reconciliation')) return Response.json(null)
    return Response.json(options?.method === 'PUT'
      ? { ...shopping, items: JSON.parse(String(options.body)).items, version: 'saved' } : shopping)
  })
  vi.stubGlobal('fetch', fetch)
  const clipboard = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { onLine: true, clipboard: { writeText: clipboard } })
  openPage(`/shopping?day=${day}`)
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Purchased Flour' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add item' }))
  fireEvent.change(screen.getByLabelText('Ingredient name'), { target: { value: 'Salt' } })
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add item'}))
  fireEvent.click(screen.getByRole('button', { name: 'Save list' }))
  await screen.findByText('Shopping list saved.')
  const write = fetch.mock.calls.find(([, options]) => options?.method === 'PUT')
  expect(JSON.parse(String(write?.[1]?.body))).toMatchObject({
    version: 'initial', items: [{ name: 'Flour', status: 'purchased' }, { name: 'Salt', quantity: null, status: 'needed' }],
  })
  fireEvent.click(screen.getByRole('button', { name: 'Share Shopping List' }))
  fireEvent.change(screen.getByLabelText('Include in share'), { target: { value: 'all' } })
  fireEvent.click(screen.getByRole('button', { name: 'Copy text' }))
  await waitFor(() => expect(clipboard).toHaveBeenCalledWith(
    `Shopping list for ${day}\n- Flour — 300 g (Purchased)\n- Salt — amount not specified (Needed)`,
  ))
})
