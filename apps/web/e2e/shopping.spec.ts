import { expect, test } from '@playwright/test'
import type { ShoppingList } from '../src/api/household'

type PngLine = { text: string; width: number; height: number; x: number; y: number; textWidth: number }
type PngShare = { keys: string[]; active: boolean; type: string; signature: number[]; name: string }

declare global {
  interface Window {
    recordPngLine(line: PngLine): void
    recordPngShare(share: PngShare): void
  }
}

const day = '2026-12-29'
const initial: ShoppingList = {
  day, version: 'v1', items: [
    { id: 'flour', name: 'Whole grain bread flour', quantity: 250, unit: 'g', status: 'needed', group: 'Baking' },
    { id: 'salt', name: 'Sea salt', quantity: null, unit: '', status: 'available' },
    { id: 'oil', name: 'Olive oil', quantity: 1.5, unit: 'tbsp', status: 'needed' },
  ],
}

for (const width of [375, 390, 430]) {
  test.describe(`shopping at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true })

    test('keeps shopping controls and both share previews inside the mobile viewport', async ({ page, context }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'])
      await context.route('**/api/shopping**', async (route) => {
        const path = new URL(route.request().url()).pathname
        await route.fulfill({ json: path.endsWith('/reconciliation') ? null : path.endsWith('/shopping') ? [day] : initial })
      })
      await page.goto(`/shopping?day=${day}`)
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
      if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload()
      await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
      const flour = page.getByText('Whole grain bread flour')
      await expect(flour).toBeVisible()
      await expect(page.getByText('Sea salt')).toBeHidden()
      const status = page.locator('.shopping-check').first()
      const more = page.getByRole('button', { name: 'More actions for Whole grain bread flour' })
      for (const control of [status, more]) {
        const box = await control.boundingBox()
        expect(box?.width).toBeGreaterThanOrEqual(44)
        expect(box?.height).toBeGreaterThanOrEqual(44)
      }
      const fits = () => page.evaluate(() => ({
        width: innerWidth, fits: document.documentElement.scrollWidth <= innerWidth,
      }))
      expect(await fits()).toEqual({ width, fits: true })
      await more.tap()
      await page.getByRole('button', { name: 'Edit item' }).tap()
      const editor = page.getByRole('dialog', { name: 'Edit item' })
      await expect(editor.getByLabel('Ingredient name')).toHaveValue('Whole grain bread flour')
      await page.keyboard.press('Escape')
      await expect(editor).toBeHidden()
      await page.getByRole('button', { name: 'Share Shopping List' }).tap()
      const share = page.getByRole('dialog', { name: 'Share Shopping List' })
      await expect(share.getByLabel('Shopping list text')).toHaveValue(
        `Remaining shopping items for ${day}\n- Whole grain bread flour — 250 g\n- Olive oil — 1.5 tbsp`,
      )
      await share.getByRole('button', { name: 'Copy text' }).tap()
      await expect(share.getByRole('status')).toHaveText('Shopping list copied.')
      const clipboard = await page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, '\n'))
      expect(clipboard).toBe(await share.getByLabel('Shopping list text').inputValue())
      await share.getByLabel('Include in share').selectOption('all')
      await expect(share.getByLabel('Shopping list text')).toHaveValue(/Sea salt.*Already available/)
      await share.getByLabel('Format').selectOption('png')
      const image = share.getByRole('img', { name: 'Shopping list PNG, page 1 of 1' })
      await expect(image).toBeVisible()
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(720)
      await expect(share.getByRole('link', { name: 'Open image' })).toHaveAttribute('href', /^blob:/)
      const download = page.waitForEvent('download')
      await share.getByRole('link', { name: 'Download PNG' }).tap()
      expect((await download).suggestedFilename()).toBe(`shopping-list-${day}.png`)
      expect(await fits()).toEqual({ width, fits: true })
    })
  })
}

test('preserves draft edits before reconciling with the current menu version', async ({ page }) => {
  let list = initial
  let applied = false
  await page.route('**/api/shopping**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/reconciliation')) {
      if (request.method() === 'POST') {
        expect(request.postDataJSON()).toEqual({ version: 'v2', menu_version: 'menu-2' })
        list = { ...list, version: 'v3', items: [...list.items, {
          id: 'lemon', name: 'Lemon', quantity: 1, unit: 'piece', status: 'needed',
        }] }
        applied = true
        await route.fulfill({ json: list })
      } else {
        await route.fulfill({ json: applied ? null : {
          version: list.version, menu_version: 'menu-2', previous: [], requirements: [],
          proposed: list.items, legacy: false,
        } })
      }
    } else if (request.method() === 'PUT') {
      const data = request.postDataJSON()
      expect(data.version).toBe('v1')
      expect(data.items).toMatchObject([
        { name: 'Whole grain bread flour', status: 'purchased' },
        { name: 'Sea salt', status: 'available' },
        { name: 'Extra virgin olive oil', quantity: 2, status: 'needed' },
      ])
      expect(data.items).toHaveLength(3)
      list = { ...list, version: 'v2', items: data.items }
      await route.fulfill({ json: list })
    } else {
      await route.fulfill({ json: path.endsWith('/shopping') ? [day] : list })
    }
  })
  await page.goto(`/shopping?day=${day}`)
  await expect(page.getByRole('heading', { name: 'Proposed shopping list' })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Purchased Whole grain bread flour' }).click()
  await page.getByText('Completed (2)').click()
  await expect(page.getByRole('checkbox', { name: 'Purchased Whole grain bread flour' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Purchased Sea salt' })).not.toBeChecked()
  await page.getByRole('button', { name: 'More actions for Olive oil' }).click()
  await page.getByRole('button', { name: 'Edit item' }).click()
  await page.getByLabel('Ingredient name').fill('Extra virgin olive oil')
  await page.getByLabel('Quantity').fill('2')
  await page.getByRole('button', { name: 'Done editing' }).click()
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Ingredient name').fill('Temporary ingredient')
  await page.getByRole('dialog').getByRole('button', { name: 'Add item' }).click()
  await page.getByRole('button', { name: 'More actions for Temporary ingredient' }).click()
  await page.getByRole('button', { name: 'Remove item' }).click()
  const apply = page.getByRole('button', { name: 'Apply reconciliation' })
  await expect(apply).toBeDisabled()
  await page.getByRole('button', { name: 'Save list' }).click()
  await expect(apply).toBeEnabled()
  await apply.click()
  await expect(page.getByText('Lemon', { exact: true })).toBeVisible()
  await expect(page.getByText('Completed (2)')).toBeVisible()
})

test('exports every page of a long Chinese list and shares the selected page as a PNG file', async ({ page }) => {
  const items = Array.from({ length: 64 }, (_, index): ShoppingList['items'][number] => ({
    id: String(index),
    name: index === 0 ? '新鲜蔬菜'.repeat(30) : `食材 ${index}`,
    quantity: index + 1,
    unit: '克',
    status: index === 63 ? 'purchased' : 'needed',
  }))
  const draws: PngLine[] = []
  await page.exposeFunction('recordPngLine', (line: PngLine) => draws.push(line))
  const fileShares: PngShare[] = []
  await page.exposeFunction('recordPngShare', (share: PngShare) => fileShares.push(share))
  await page.addInitScript(() => {
    localStorage.setItem('recipe-assistant-language', 'zh')
    const fillText = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
      window.recordPngLine({
        text, x, y, width: this.canvas.width, height: this.canvas.height, textWidth: this.measureText(text).width,
      })
      fillText.call(this, text, x, y)
    }
    Object.defineProperties(navigator, {
      canShare: { value: (data: ShareData) => data.files?.[0]?.type === 'image/png' },
      share: { value: async (data: ShareData) => {
        const active = navigator.userActivation.isActive
        const file = data.files![0]
        window.recordPngShare({
          keys: Object.keys(data), name: file.name, type: file.type, active,
          signature: Array.from(new Uint8Array(await file.slice(0, 8).arrayBuffer())),
        })
        throw new DOMException('Dismissed', 'AbortError')
      } },
    })
  })
  await page.route('**/api/shopping**', async (route) => {
    const path = new URL(route.request().url()).pathname
    await route.fulfill({ json: path.endsWith('/reconciliation') ? null : path.endsWith('/shopping') ? [day] : { ...initial, items } })
  })
  await page.goto(`/shopping?day=${day}`)
  await page.getByRole('button', { name: '分享购物清单' }).click()
  await expect(page.getByRole('button', { name: '系统分享' })).toBeDisabled()
  await page.getByLabel('格式').selectOption('png')
  const picker = page.getByLabel('图片页码')
  await expect(picker).toBeVisible()
  expect(draws.some(({ text }) => text === '食材 63')).toBe(false)
  expect(draws.filter(({ text }) => text.includes('新鲜') || /^[新鲜蔬菜]+$/.test(text)).map(({ text }) => text).join('')).toBe(items[0].name)
  draws.length = 0
  await page.getByLabel('分享范围').selectOption('all')
  await expect.poll(() => draws.some(({ text }) => text === '64 克 (已购买)')).toBe(true)
  expect(draws.find(({ text }) => text.includes(day))?.text).toContain('所有项目')
  expect(draws.filter(({ text }) => /^食材 \d+$/.test(text))).toHaveLength(63)
  for (const { x, y, width, height, textWidth } of draws.filter(({ text }) => !text.includes(' / '))) {
    expect(x + textWidth).toBeLessThanOrEqual(width)
    expect(y + 37).toBeLessThanOrEqual(height)
    expect(height).toBeLessThanOrEqual(1600)
  }
  const pages = await picker.locator('option').count()
  expect(pages).toBeGreaterThan(1)
  await picker.selectOption(String(pages - 1))
  await page.getByRole('button', { name: '分享 PNG' }).click()
  await expect.poll(() => fileShares[0]).toEqual({
    keys: ['files'], active: true, type: 'image/png', signature: [137, 80, 78, 71, 13, 10, 26, 10],
    name: `shopping-list-${day}-${pages}-of-${pages}.png`,
  })
  await expect(page.getByRole('status')).toHaveText('图片分享未完成。请重试或保存 PNG。')
  await expect(page.getByRole('link', { name: '下载 PNG' })).toHaveAttribute('download', fileShares[0].name)
})

test('requires confirmation, keeps the list deleted after reload, and supports explicit regeneration', async ({ page, context }) => {
  let list: ShoppingList | undefined = initial
  let deletes = 0
  let generated = 0
  await context.route('**/api/shopping**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'DELETE') {
      expect(url.pathname).toBe(`/api/shopping/${day}`)
      expect(url.searchParams.get('version')).toBe(list?.version)
      list = undefined
      deletes += 1
      await route.fulfill({ status: 204 })
    } else if (request.method() === 'POST') {
      generated += 1
      list = { ...initial, version: 'replacement' }
      await route.fulfill({ status: 201, json: list })
    } else if (url.pathname.endsWith('/shopping')) {
      await route.fulfill({ json: list ? [day] : [] })
    } else if (url.pathname.endsWith('/reconciliation')) {
      await route.fulfill({ json: null })
    } else if (list) {
      await route.fulfill({ json: list })
    } else {
      await route.fulfill({ status: 404, json: { detail: 'No shopping list for this date.' } })
    }
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/shopping?day=${day}`)
  async function openConfirmation() {
    await page.getByRole('button', { name: 'Shopping list actions' }).click()
    await page.getByRole('button', { name: 'Delete shopping list', exact: true }).click()
    return page.getByRole('dialog', { name: 'Delete shopping list?' })
  }
  await (await openConfirmation()).getByRole('button', { name: 'Cancel' }).click()
  expect(deletes).toBe(0)
  await expect(page.getByText('Whole grain bread flour')).toBeVisible()
  await (await openConfirmation()).getByRole('button', { name: 'Confirm delete shopping list' }).click()
  const empty = page.getByRole('heading', { name: 'No shopping list for this date' })
  await expect(empty).toBeVisible()
  await expect(page.getByLabel('Saved dates').locator('option', { hasText: day })).toHaveCount(0)
  await page.reload()
  await expect(empty).toBeVisible()
  expect(deletes).toBe(1)
  expect(generated).toBe(0)
  await expect(page.getByRole('link', { name: 'Open daily menu' })).toHaveAttribute('href', `/menus?day=${day}`)
  await page.getByRole('button', { name: 'Generate shopping list' }).click()
  await expect(page.getByText('Whole grain bread flour')).toBeVisible()
  expect(generated).toBe(1)
})
