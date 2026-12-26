import { isArrayOf, isRecipeAmount, isRecord, jsonRequest, request } from './recipes'
import type { RecipeAmount } from '../types/recipe'

export interface MenuSlot {
  dish_type: string | null
  servings: number
}

export interface MenuDish extends MenuSlot {
  recipe_id: string
  title: string
  recipe_servings: number
  ingredients: RecipeAmount[]
}

export interface Menu {
  day: string
  version: string
  dishes: MenuDish[]
}

export type ItemStatus = 'needed' | 'purchased' | 'available'
export interface ShoppingItem extends RecipeAmount {
  id: string
  status: ItemStatus
}

export interface ShoppingList {
  day: string
  version: string
  items: ShoppingItem[]
}

function isMenuDish(value: unknown): value is MenuDish {
  return isRecord(value)
    && typeof value.recipe_id === 'string' && typeof value.title === 'string'
    && (value.dish_type === null || typeof value.dish_type === 'string')
    && typeof value.servings === 'number' && typeof value.recipe_servings === 'number'
    && isArrayOf(value.ingredients, isRecipeAmount)
}

function isMenu(value: unknown): value is Menu {
  return isRecord(value) && typeof value.day === 'string' && typeof value.version === 'string'
    && isArrayOf(value.dishes, isMenuDish)
}

function isShoppingItem(value: unknown): value is ShoppingItem {
  return isRecord(value) && typeof value.id === 'string'
    && (value.status === 'needed' || value.status === 'purchased' || value.status === 'available')
    && isRecipeAmount(value)
}

function isShopping(value: unknown): value is ShoppingList {
  return isRecord(value) && typeof value.day === 'string' && typeof value.version === 'string'
    && isArrayOf(value.items, isShoppingItem)
}

const isDates = (value: unknown): value is string[] => isArrayOf(value, (day): day is string => typeof day === 'string')
const noContent = (value: unknown): value is undefined => value === undefined

export function getMenuDays(signal?: AbortSignal) {
  return request('/menus', isDates, { signal })
}

export function getMenu(day: string, signal?: AbortSignal) {
  return request(`/menus/${day}`, isMenu, { signal })
}

export function createMenu(day: string, slots: MenuSlot[]) {
  return request(`/menus/${day}`, isMenu, jsonRequest('POST', { slots }))
}

export function replaceDish(menu: Menu, index: number) {
  return request(`/menus/${menu.day}/dishes/${index}/replacement`, isMenu, jsonRequest('POST', { version: menu.version }))
}

export function changeServings(menu: Menu, index: number, servings: number) {
  return request(`/menus/${menu.day}/dishes/${index}`, isMenu, jsonRequest('PATCH', { version: menu.version, servings }))
}

export function deleteMenu(menu: Menu) {
  return request(`/menus/${menu.day}?version=${encodeURIComponent(menu.version)}`, noContent, { method: 'DELETE' })
}

export function getShoppingDays(signal?: AbortSignal) {
  return request('/shopping', isDates, { signal })
}

export function getShopping(day: string, signal?: AbortSignal) {
  return request(`/shopping/${day}`, isShopping, { signal })
}

export function generateShopping(day: string) {
  return request(`/shopping/${day}`, isShopping, { method: 'POST' })
}

export function saveShopping(list: ShoppingList, items: ShoppingItem[]) {
  return request(`/shopping/${list.day}`, isShopping, jsonRequest('PUT', { version: list.version, items }))
}
