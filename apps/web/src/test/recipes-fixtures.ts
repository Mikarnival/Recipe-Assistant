import type { ManagedRecipe, RecipeSummary } from '../types/recipe'

export const summary: RecipeSummary = {
  id: 'recipe-001',
  title: 'Tomato and Eggs',
  category: 'Main',
  servings: 2,
  is_favorite: true,
}

export const detail: ManagedRecipe = {
  ...summary,
  ingredients: [{ name: 'Tomato', quantity: 250, unit: 'g' }],
  preparation_tasks: ['Slice the tomato.'],
  steps: [{ instruction: 'Cook the tomato.' }, { instruction: 'Add the eggs.' }],
  cuisine: null,
  dish_type: null,
  tags: [],
  preparation_minutes: null,
  cooking_minutes: null,
}
