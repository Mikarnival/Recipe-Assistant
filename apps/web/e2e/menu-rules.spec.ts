import { expect, test } from '@playwright/test'
import type { Menu } from '../src/api/household'

test('allows each menu role to be changed repeatedly in the mobile rule editor', async ({ page }) => {
  const day = '2026-12-29'
  let menu: Menu = {
    day, version: 'v1', dishes: [
      { recipe_id: 'a', title: 'Soup', dish_type: 'Soup', servings: 2, recipe_servings: 2, ingredients: [] },
      { recipe_id: 'b', title: '冷盘', dish_type: '冷菜', servings: 3, recipe_servings: 3, ingredients: [] },
    ],
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('recipe-assistant-language', 'zh'))
  await page.route('**/api/menus**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/menus')) return route.fulfill({ json: [day] })
    if (path.endsWith('/requirements')) return route.fulfill({ json: { requirements: [], dishes: [[], []] } })
    if (request.method() === 'PUT') {
      expect(request.postDataJSON()).toEqual({
        version: 'v1', slots: [{ dish_type: 'Vegetable side dish', servings: 2 }, { dish_type: '冷菜', servings: 3 }],
      })
      menu = { ...menu, version: 'v2', dishes: [{ ...menu.dishes[0], dish_type: 'Vegetable side dish' }, menu.dishes[1]] }
    }
    return route.fulfill({ json: menu })
  })

  await page.goto(`/menus?day=${day}`)
  await page.getByRole('button', { name: '编辑菜单规则' }).click()
  const first = page.getByRole('combobox', { name: '菜单角色 1' })
  const second = page.getByRole('combobox', { name: '菜单角色 2' })
  await expect(first).toHaveValue('Soup')
  await expect(second).toHaveValue('custom')
  await expect(page.getByLabel('角色 2 的自定义菜品类型')).toHaveValue('冷菜')
  await first.selectOption({ label: '甜点' })
  await second.selectOption({ label: '汤' })
  await first.selectOption({ label: '蔬菜配菜' })
  await second.selectOption({ label: '任意菜单角色' })
  await expect(first).toHaveValue('Vegetable side dish')
  await second.selectOption({ label: '自定义菜品类型' })
  const customRole = page.getByLabel('角色 2 的自定义菜品类型')
  await expect(customRole).toHaveValue('冷菜')
  await customRole.fill('   ')
  expect(await customRole.evaluate((input: HTMLInputElement) => input.validity.patternMismatch)).toBe(true)
  await customRole.fill('冷菜')
  const saved = page.waitForResponse((response) =>
    response.request().method() === 'PUT' && response.url().endsWith(`/api/menus/${day}`))
  const regenerate = page.locator('form').filter({ has: first }).getByRole('button', { name: '重新生成菜单' })
  await regenerate.click()
  expect((await saved).ok()).toBe(true)
})
