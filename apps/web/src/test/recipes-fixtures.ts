import type { RecipeDetail, RecipeSummary } from '../types/recipe'

export const summary: RecipeSummary = {
  id: 'recipe-001',
  title: 'Tomato and Eggs',
  category: 'Main',
  servings: 2,
  is_favorite: true,
}

export const detail: RecipeDetail = {
  ...summary,
  ingredients: [{ name: 'Tomato', quantity: 250, unit: 'g' }],
  preparation_tasks: ['Slice the tomato.'],
  steps: [{ instruction: 'Cook the tomato.' }, { instruction: 'Add the eggs.' }],
}
