import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { ShoppingList } from '../src/api/household'
import { detail, summary } from '../src/test/recipes-fixtures'

const storageKey = 'recipe-assistant-theme'

async function chooseTheme(page: Page, name: string) {
  const settings = page.getByRole('button', { name: 'Settings', exact: true })
  await settings.click()
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await dialog.getByText(name, { exact: true }).click()
  await expect(dialog.getByRole('radio', { name, exact: true })).toBeChecked()
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(settings).toBeFocused()
}

async function expectPageFits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

test('switches themes in place, loads Pixel art, and restores the theme and language after reload', async ({ context, page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await context.route('**/api/recipes**', (route) => route.fulfill({ json: [summary] }))
  await context.route('**/api/library/recipes/' + summary.id, (route) => route.fulfill({ json: detail }))
  await page.goto('/?q=Tomato')
  const html = page.locator('html')
  const picture = page.locator('main .recipe-card__art img')
  await expect(html).toHaveAttribute('data-theme', 'paper-kitchen')
  await expect(page.getByRole('link', { name: new RegExp(summary.title) })).toBeVisible()
  await expect(page.locator('main img')).toHaveCount(0)
  await expectPageFits(page)

  const search = page.getByRole('searchbox')
  await search.fill('Tomato and Eggs')
  await chooseTheme(page, 'Pixel Kitchen')
  await expect(html).toHaveAttribute('data-theme', 'pixel-kitchen')
  await expect(page).toHaveURL(/\?q=Tomato$/)
  await expect(search).toHaveValue('Tomato and Eggs')
  await expect(picture).toHaveCount(1)
  await expect(picture).toHaveAttribute('alt', '')
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expectPageFits(page)

  await page.getByRole('link', { name: new RegExp(summary.title) }).click()
  await expect(page.getByRole('heading', { name: detail.title, exact: true })).toBeVisible()
  await page.getByRole('button', { name: '中文', exact: true }).click()
  await expect(html).toHaveAttribute('lang', 'zh-CN')
  await expect(html).toHaveAttribute('data-theme', 'pixel-kitchen')
  await page.reload()
  await expect(html).toHaveAttribute('lang', 'zh-CN')
  await expect(html).toHaveAttribute('data-theme', 'pixel-kitchen')
  await expect(page.getByRole('heading', { name: detail.title, exact: true })).toBeVisible()

  await page.getByRole('button', { name: '设置', exact: true }).click()
  const localized = page.getByRole('dialog', { name: '设置' })
  await expect(localized.getByRole('radio', { name: '像素厨房', exact: true })).toBeChecked()
  await localized.getByText('纸感厨房', { exact: true }).click()
  await expect(html).toHaveAttribute('data-theme', 'paper-kitchen')
  await expect(html).toHaveAttribute('lang', 'zh-CN')
  await localized.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(page.getByRole('heading', { name: detail.title, exact: true })).toBeVisible()
})

test('migrates the legacy Pixel preference and falls back to Paper for invalid stored values', async ({ context, page }) => {
  await context.route('**/api/recipes**', (route) => route.fulfill({ json: [summary] }))
  await page.goto('/')
  for (const [stored, canonical] of [['pixel', 'pixel-kitchen'], ['unknown-theme', 'paper-kitchen']]) {
    await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: storageKey, value: stored })
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', canonical)
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), storageKey)).toBe(canonical)
  }
})

test('keeps unsaved shopping items and purchase status when switching themes on a narrow phone', async ({ context, page }) => {
  const day = '2026-12-29'
  let list: ShoppingList = {
    day, version: 'v1', items: [{ id: 'flour', name: 'Whole grain bread flour', quantity: 250, unit: 'g', status: 'needed' }],
  }
  const writes: unknown[] = []
  await page.setViewportSize({ width: 320, height: 740 })
  await context.route('**/api/shopping**', async (route) => {
    const request = route.request()
    const pathname = new URL(request.url()).pathname
    if (pathname.endsWith('/reconciliation')) return route.fulfill({ json: null })
    if (pathname.endsWith('/shopping')) return route.fulfill({ json: [day] })
    if (request.method() === 'PUT') {
      const body = request.postDataJSON() as Pick<ShoppingList, 'items' | 'version'>
      writes.push(body)
      list = { day, version: 'v2', items: body.items }
    }
    return route.fulfill({ json: list })
  })

  await page.goto('/shopping?day=' + day)
  await page.getByRole('checkbox', { name: 'Purchased Whole grain bread flour' }).click()
  await page.getByText('Completed (1)').click()
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Add item' })
  await editor.getByLabel('Ingredient name').fill('Tomatoes')
  await editor.getByLabel('Quantity').fill('3')
  await editor.getByLabel('Unit').fill('piece')
  await editor.getByRole('button', { name: 'Add item', exact: true }).click()
  await expectPageFits(page)

  await chooseTheme(page, 'Pixel Kitchen')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'pixel-kitchen')
  await expect(page).toHaveURL(/\/shopping\?day=2026-12-29$/)
  await expect(page.getByText('Tomatoes')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Purchased Whole grain bread flour' })).toBeChecked()
  await expectPageFits(page)
  expect(writes).toHaveLength(0)
  await page.getByRole('button', { name: 'Save list' }).click()
  await expect(page.getByText('Shopping list saved.')).toBeVisible()
  expect(writes).toMatchObject([{
    version: 'v1',
    items: [{ name: 'Whole grain bread flour', status: 'purchased' }, { name: 'Tomatoes', quantity: 3, unit: 'piece' }],
  }])
})
