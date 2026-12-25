export interface RecipeSummary {
  id: string
  title: string
  category: string
  servings: number
  is_favorite: boolean
}

export type RecipeSort = 'title_asc' | 'title_desc'

export interface RecipeQuery {
  q?: string
  category?: string
  favorite?: boolean
  sort?: RecipeSort
}

export interface Ingredient {
  name: string
  quantity: number
  unit: string
}

export interface CookingStep {
  instruction: string
}

export interface RecipeDetail extends RecipeSummary {
  ingredients: Ingredient[]
  preparation_tasks: string[]
  steps: CookingStep[]
}
