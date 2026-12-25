export interface RecipeSummary {
  id: string
  title: string
  category: string
  servings: number
  is_favorite: boolean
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
