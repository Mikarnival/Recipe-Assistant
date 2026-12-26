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

export interface RecipeAmount extends Omit<Ingredient, 'quantity'> {
  quantity: number | null
}

export interface RecipeDraft extends Omit<RecipeDetail, 'id' | 'is_favorite' | 'ingredients'> {
  ingredients: RecipeAmount[]
  cuisine: string | null
  dish_type: string | null
  cuisines?: string[] | null
  menu_roles?: string[] | null
  tags: string[]
  preparation_minutes: number | null
  cooking_minutes: number | null
}

export interface ManagedRecipe extends RecipeDraft {
  id: string
  is_favorite: boolean
}
