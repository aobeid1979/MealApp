// Shapes of the data the MealApp API returns, shared by every feature.

export type Category = {
  id: number;
  name: string;
  description: string | null;
};

export type IngredientCategory = {
  id: number;
  name: string;
  description: string | null;
};

export type Unit = {
  id: number;
  name: string;
  shortName: string;
};

export type Ingredient = {
  id: number;
  name: string;
  description: string | null;
  imageUrl: string | null;
  ingredientCategoryId: number;
  ingredientCategoryName: string | null;
};

export type Recipe = {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string | null;
  preparationTimeMinutes: number;
  cookingTimeMinutes: number;
  servings: number;
  categoryId: number;
  categoryName: string | null;
};

/** One page of recipes from GET /api/recipe/browse. */
export type RecipePage = {
  items: Recipe[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  sort: "title" | "quickest" | "newest";
};

/** One ingredient row of a recipe, as managed on the admin screen. */
export type RecipeIngredient = {
  id: number;
  recipeId: number;
  ingredientId: number;
  ingredientName: string | null;
  quantity: number;
  unitId: number;
  unitShortName: string | null;
};

export type RecipeStep = {
  id: number;
  recipeId: number;
  stepNumber: number;
  instruction: string;
};

export type RecipeTool = {
  id: number;
  recipeId: number;
  name: string;
};

/** One ingredient line inside RecipeDetails. */
export type RecipeDetailsIngredient = {
  ingredientId: number;
  ingredientName: string | null;
  quantity: number;
  unitId: number;
  unitName: string | null;
  unitShortName: string | null;
};

export type RecipeDetails = Recipe & {
  ingredients: RecipeDetailsIngredient[];
  steps: RecipeStep[];
  tools: RecipeTool[];
};

export type FavoriteRecipe = {
  id: number;
  recipeId: number;
  recipeTitle: string | null;
  recipeDescription: string | null;
  recipeImageUrl: string | null;
  preparationTimeMinutes: number;
  cookingTimeMinutes: number;
  servings: number;
  categoryId: number;
  categoryName: string | null;
  createdAt: string;
};

export type MealPlanItem = {
  id: number;
  recipeId: number;
  recipeTitle: string | null;
  recipeImageUrl: string | null;
  servings: number;
  plannedDate: string;
  createdAt: string;
};

export type ShoppingListItem = {
  id: number;
  ingredientId: number | null;
  ingredientName: string | null;
  customName: string | null;
  itemName: string | null;
  ingredientCategoryId: number | null;
  ingredientCategoryName: string | null;
  quantity: number | null;
  unitId: number | null;
  unitName: string | null;
  unitShortName: string | null;
  isChecked: boolean;
  isGenerated: boolean;
};

export type ShoppingList = {
  id: number;
  name: string;
  createdAt: string;
  items: ShoppingListItem[];
};

export type ShoppingListGroup = {
  categoryId: number | null;
  categoryName: string | null;
  items: ShoppingListItem[];
};
