import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

it('localizes shopping units in Chinese, including the share preview', async () => {
  const list = { ...shopping, items: [
    { id: 'eggs', name: '鸡蛋', unit: 'piece', quantity: 2, status: 'needed' },
    { id: 'water', name: '水', unit: 'ml', quantity: 250, status: 'needed' },
    { id: 'tofu', name: '豆腐', unit: '盒', quantity: 1, status: 'needed' },
  ] }
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    Response.json(url.endsWith('/reconciliation') ? null : url.endsWith('/shopping') ? [] : list)))
  open('/shopping?day=2026-12-29')
  expect(await screen.findByText('2 piece')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '中文' }))
  expect(screen.getByText('2 个')).toBeTruthy()
  expect(screen.getByText('250 毫升')).toBeTruthy()
  expect(screen.getByText('1 盒')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '分享购物清单' }))
  const preview = screen.getByLabelText('购物清单文本') as HTMLTextAreaElement
  expect(preview.value).toContain('鸡蛋 — 2 个')
  expect(preview.value).not.toContain('piece')
})

it('shows localized units when editing and preserves stored units unless changed', async () => {
  const fetch = vi.fn(async (url: string, options?: RequestInit) => {
    if (url.endsWith('/reconciliation')) return Response.json(null)
    if (url.endsWith('/shopping')) return Response.json([])
    return Response.json(options?.method === 'PUT'
      ? { ...shopping, items: JSON.parse(String(options.body)).items, version: 'v2' } : shopping)
  })
  vi.stubGlobal('fetch', fetch)
  open('/shopping?day=2026-12-29')
  await screen.findByText('Flour')
  fireEvent.click(screen.getByRole('button', { name: '中文' }))
  const editFlour = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Flour的更多操作' }))
    fireEvent.click(screen.getByRole('button', { name: '编辑物品' }))
    return screen.getByLabelText<HTMLInputElement>('单位')
  }
  expect(editFlour().value).toBe('克')
  fireEvent.change(screen.getByLabelText('用量'), { target: { value: '75' } })
  fireEvent.click(screen.getByRole('button', { name: '完成编辑' }))
  fireEvent.click(screen.getByRole('button', { name: '保存清单' }))
  await screen.findByText('购物清单已保存。')

  fireEvent.change(editFlour(), { target: { value: '袋' } })
  fireEvent.click(screen.getByRole('button', { name: '完成编辑' }))
  fireEvent.click(screen.getByRole('button', { name: '保存清单' }))
  const writes = fetch.mock.calls.filter(([, options]) => options?.method === 'PUT')
  expect(writes.map(([, options]) => JSON.parse(String(options?.body)).items[0])).toMatchObject([
    { name: 'Flour', unit: 'g', quantity: 75 },
    { name: 'Flour', unit: '袋', quantity: 75 },
  ])
})

it('shows readable rows, filters remaining items, and offers explicit copy after a native share failure', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    Response.json(url.endsWith('/reconciliation') ? null : url.endsWith('/shopping') ? [] : shopping)))
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { onLine: true, share: vi.fn().mockRejectedValue(new Error('Unavailable')), clipboard: { writeText } })
  open('/shopping?day=2026-12-29')
  await screen.findByText('Flour')
  expect(screen.queryByLabelText('Ingredient name')).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show remaining only' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Group items' }))
  expect(screen.getByRole('heading', { name: 'Baking' })).toBeTruthy()
  expect(screen.queryByText('Tea')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Share Shopping List' }))
  fireEvent.click(screen.getByRole('button', { name: 'System share' }))
  await screen.findByText('System sharing could not open. Copy the text to share it.')
  expect(writeText).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Copy text' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(
    'Remaining shopping items for 2026-12-29\n- Flour — 50 g',
  ))
})

it('opens the native share directly from the click and keeps the preview on cancellation', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    Response.json(url.endsWith('/reconciliation') ? null : url.endsWith('/shopping') ? [] : shopping)))
  const share = vi.fn().mockRejectedValue(new DOMException('Dismissed', 'AbortError'))
  const writeText = vi.fn()
  vi.stubGlobal('navigator', { onLine: true, share, clipboard: { writeText } })
  open('/shopping?day=2026-12-29')
  fireEvent.click(await screen.findByRole('button', { name: 'Share Shopping List' }))
  const text = 'Remaining shopping items for 2026-12-29\n- Flour — 50 g'
  expect((screen.getByLabelText('Shopping list text') as HTMLTextAreaElement).value).toBe(text)
  expect(share).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'System share' }))
  expect(share).toHaveBeenCalledWith({ text })
  await screen.findByText('No share completed. Try again or copy the text.')
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(writeText).not.toHaveBeenCalled()
})

it('offers a selectable preview when native sharing and clipboard access are unavailable', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    Response.json(url.endsWith('/reconciliation') ? null : url.endsWith('/shopping') ? [] : shopping)))
  const share = vi.fn()
  vi.stubGlobal('navigator', {
    onLine: true, share, canShare: () => false,
    clipboard: { writeText: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')) },
  })
  open('/shopping?day=2026-12-29')
  fireEvent.click(await screen.findByRole('button', { name: 'Share Shopping List' }))
  expect((screen.getByRole('button', { name: 'System share' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Copy text' }))
  await screen.findByText('Clipboard access is unavailable. Select and copy the preview manually.')
  const preview = screen.getByLabelText('Shopping list text') as HTMLTextAreaElement
  expect(document.activeElement).toBe(preview)
  expect(preview.selectionEnd - preview.selectionStart).toBe(preview.value.length)
  expect(share).not.toHaveBeenCalled()
})

it('keeps purchase and availability distinct and saves only applied contextual changes', async () => {
  const fetch = vi.fn(async (url: string, options?: RequestInit) => {
    if (url.endsWith('/reconciliation')) return Response.json(null)
    if (url.endsWith('/shopping')) return Response.json([])
    return Response.json(options?.method === 'PUT'
      ? { ...shopping, items: JSON.parse(String(options.body)).items, version: 'v2' } : shopping)
  })
  vi.stubGlobal('fetch', fetch)
  open('/shopping?day=2026-12-29')
  await screen.findByText('Completed (2)')
  fireEvent.click(screen.getByText('Completed (2)'))
  expect((screen.getByRole('checkbox', { name: 'Purchased Tea' }) as HTMLInputElement).checked).toBe(true)
  expect((screen.getByRole('checkbox', { name: 'Purchased Salt' }) as HTMLInputElement).checked).toBe(false)
  expect(screen.getByText('Already available')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'More actions for Salt' }))
  fireEvent.click(screen.getByRole('button', { name: 'Mark as needed' }))
  fireEvent.click(screen.getByRole('button', { name: 'More actions for Flour' }))
  fireEvent.click(screen.getByRole('button', { name: 'Edit item' }))
  fireEvent.change(screen.getByLabelText('Ingredient name'), { target: { value: 'Discarded' } })
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
  fireEvent.click(screen.getByRole('button', { name: 'More actions for Flour' }))
  fireEvent.click(screen.getByRole('button', { name: 'Edit item' }))
  fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '75' } })
  fireEvent.change(screen.getByLabelText('Ingredient group'), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'Done editing' }))
  fireEvent.click(screen.getByRole('button', { name: 'More actions for Tea' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove item' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save list' }))
  await screen.findByText('Shopping list saved.')
  const write = fetch.mock.calls.find(([, options]) => options?.method === 'PUT')
  expect(JSON.parse(String(write?.[1]?.body))).toMatchObject({
    version: 'v1', items: [{ name: 'Flour', quantity: 75, group: null }, { name: 'Salt', status: 'needed' }],
  })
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

it('confirms shopping list deletion in Chinese and preserves the list when the request fails', async () => {
  let attempts = 0
  const fetch = vi.fn(async (url: string, options?: RequestInit) => {
    if (options?.method === 'DELETE') {
      attempts += 1
      return attempts === 1 ? Response.json({ detail: 'Try again' }, { status: 503 }) : new Response(null, { status: 204 })
    }
    if (url.endsWith('/shopping')) return Response.json(attempts < 2 ? [shopping.day] : [])
    if (url.endsWith('/reconciliation')) return Response.json(null)
    return attempts < 2 ? Response.json(shopping) : Response.json({ detail: 'No shopping list for this date.' }, { status: 404 })
  })
  vi.stubGlobal('fetch', fetch)
  localStorage.setItem('recipe-assistant-language', 'zh')
  open('/shopping?day=2026-12-29')
  async function confirmDialog() {
    fireEvent.click(await screen.findByRole('button', { name: '购物清单操作' }))
    fireEvent.click(screen.getByRole('button', { name: '删除购物清单' }))
    return within(screen.getByRole('dialog', { name: '删除购物清单？' }))
  }
  fireEvent.click((await confirmDialog()).getByRole('button', { name: '取消' }))
  expect(attempts).toBe(0)
  expect(screen.getByText('Flour')).toBeTruthy()
  const dialog = await confirmDialog()
  fireEvent.click(dialog.getByRole('button', { name: '确认删除购物清单' }))
  expect((await dialog.findByRole('alert')).textContent).toContain('重试')
  expect(screen.getByText('Flour')).toBeTruthy()
  fireEvent.click(dialog.getByRole('button', { name: '确认删除购物清单' }))
  await waitFor(() => expect(screen.queryByText('Flour')).toBeNull())
  expect(fetch.mock.calls.filter(([, options]) => options?.method === 'DELETE').map(([url]) => url))
    .toEqual(['/api/shopping/2026-12-29?version=v1', '/api/shopping/2026-12-29?version=v1'])
})

it.each([404, 409])('refreshes the saved list after a deletion conflict with HTTP %s', async (status) => {
  let attempted = false
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: RequestInit) => {
    if (options?.method === 'DELETE') {
      attempted = true
      return Response.json({ detail: status === 404 ? 'No shopping list for this date.' : 'List changed.' }, { status })
    }
    if (url.endsWith('/shopping')) return Response.json(attempted && status === 404 ? [] : [shopping.day])
    if (url.endsWith('/reconciliation')) return Response.json(null)
    if (!attempted) return Response.json(shopping)
    return status === 404
      ? Response.json({ detail: 'No shopping list for this date.' }, { status })
      : Response.json({ ...shopping, items: [{ ...shopping.items[0], name: 'Updated flour' }], version: 'v2' })
  }))
  open('/shopping?day=2026-12-29')
  fireEvent.click(await screen.findByRole('button', { name: 'Shopping list actions' }))
  fireEvent.click(screen.getByRole('button', { name: 'Delete shopping list' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm delete shopping list' }))
  if (status === 404) {
    expect(await screen.findByRole('heading', { name: 'No shopping list for this date' })).toBeTruthy()
  } else {
    const dialog = screen.getByRole('dialog')
    expect((await within(dialog).findByRole('alert')).textContent).toContain('List changed.')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reload saved list' }))
    expect(await screen.findByText('Updated flour')).toBeTruthy()
  }
})
