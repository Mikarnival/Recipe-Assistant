import { expect, test } from '@playwright/test'
import type { Page, Route } from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import type { PreviewServer } from 'vite'
import { detail, summary } from '../src/test/recipes-fixtures'

const recipeRequests = /\/api\/(?:library\/)?recipes(?:[/?]|$)/

function fixtureApi() {
  let favorite = false
  let writes = 0

  async function respond(route: Route) {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/favorite') && route.request().method() === 'PUT') {
      writes += 1
      favorite = route.request().postDataJSON().is_favorite
    }
    const recipe = { ...summary, is_favorite: favorite }
    await route.fulfill({
      json: url.pathname === '/api/recipes' ? [recipe] : { ...detail, ...recipe },
    })
  }

  return { respond, writes: () => writes }
}

async function waitForControl(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    await page.reload()
  }
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
}

async function closePreview(server?: PreviewServer) {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.httpServer.close((error) => error ? reject(error) : resolve())
    })
  }
}

test('exposes an installable manifest and icons and loads a direct recipe route', async ({ context, page, request }) => {
  await context.route(recipeRequests, fixtureApi().respond)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/recipes/${summary.id}`)
  await expect(page.getByRole('heading', { name: detail.title, level: 1 })).toBeVisible()
  await expect(page.getByText('Slice the tomato.')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  const manifestLink = page.locator('link[rel="manifest"]')
  const manifest = await request.get(await manifestLink.getAttribute('href') ?? '')
  expect(manifest.ok()).toBe(true)
  const data = await manifest.json()
  expect(data).toMatchObject({
    name: 'Recipe Assistant',
    short_name: 'Recipes',
    start_url: '/',
    display: 'standalone',
    theme_color: '#f6f5ee',
    background_color: '#f6f5ee',
  })
  expect(data.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ sizes: '192x192', purpose: 'any' }),
    expect.objectContaining({ sizes: '512x512', purpose: 'any' }),
    expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
  ]))
  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  for (const { src, sizes } of [...data.icons, { src: appleIcon, sizes: '180x180' }]) {
    const dimensions = await page.evaluate(async (url: string) => {
      const image = new Image()
      image.src = url
      await image.decode()
      return `${image.naturalWidth}x${image.naturalHeight}`
    }, src)
    expect(dimensions).toBe(sizes)
  }
  await waitForControl(page)
})

test('loads the offline shell, excludes recipe data from caches and resumes network reads', async ({ context, page }) => {
  const api = fixtureApi()
  await context.route(recipeRequests, api.respond)
  await page.goto('/')
  await waitForControl(page)
  const favorite = page.getByRole('button', { name: `Favorite ${summary.title}` })
  await expect(favorite).toBeEnabled()
  await context.unroute(recipeRequests, api.respond)
  await context.setOffline(true)
  await expect(favorite).toBeDisabled()
  expect(api.writes()).toBe(0)

  const response = await page.goto(`/recipes/${summary.id}?q=tomato`)
  expect(response?.fromServiceWorker()).toBe(true)
  await expect(page.getByText(/You’re offline. Recipe data requires a connection/)).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Reconnect to load recipe data')
  await expect(page.getByRole('heading', { level: 1, name: detail.title })).toHaveCount(0)
  const cachedPaths = await page.evaluate(async () => (
    await Promise.all((await caches.keys()).map(async (key) => (await (await caches.open(key)).keys())
      .map((request) => new URL(request.url).pathname)))
  ).flat())
  expect(cachedPaths).toContain('/index.html')
  expect(cachedPaths.some((path) => path.startsWith('/assets/') && path.endsWith('.js'))).toBe(true)
  expect(cachedPaths.some((path) => path.startsWith('/api/'))).toBe(false)
  expect(await page.evaluate(async () => {
    try { await fetch('/api/recipes'); return false } catch { return true }
  })).toBe(true)

  await context.route(recipeRequests, api.respond)
  await context.setOffline(false)
  await expect(page.getByRole('heading', { level: 1, name: detail.title })).toBeVisible()
  expect(api.writes()).toBe(0)
  await page.getByRole('link', { name: 'Recipe library' }).click()
  await expect(favorite).toBeEnabled()
  await favorite.click()
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')
  expect(api.writes()).toBe(1)
})

test('keeps the active shell until the user applies a waiting update', async ({ context, page }) => {
  const port = 4177
  const baseURL = `http://127.0.0.1:${port}`
  const nextBuild = await mkdtemp(join(tmpdir(), 'recipe-pwa-update-'))
  let server: PreviewServer | undefined

  try {
    await context.route(recipeRequests, fixtureApi().respond)
    server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
    await page.goto(`${baseURL}/?q=tomato`)
    await waitForControl(page)
    await expect(page.getByRole('heading', { level: 3, name: summary.title })).toBeVisible()

    await build({
      build: { outDir: nextBuild },
      plugins: [{
        name: 'pwa-test-next-revision',
        transformIndexHtml: () => [{
          tag: 'meta',
          attrs: { name: 'pwa-test-revision', content: 'next' },
          injectTo: 'head',
        }],
      }],
    })
    await closePreview(server)
    server = undefined
    server = await preview({ build: { outDir: nextBuild }, preview: { host: '127.0.0.1', port, strictPort: true } })

    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update() })
    const update = page.getByRole('button', { name: 'Update app' })
    await expect(update).toBeVisible()
    expect(await page.locator('meta[name="pwa-test-revision"]').count()).toBe(0)
    await update.click()
    await expect(page.locator('meta[name="pwa-test-revision"]')).toHaveAttribute('content', 'next')
    await expect(page.getByRole('heading', { level: 3, name: summary.title })).toBeVisible()
    expect(new URL(page.url()).search).toBe('?q=tomato')
  } finally {
    try {
      await closePreview(server)
    } finally {
      await rm(nextBuild, { recursive: true, force: true })
    }
  }
})
