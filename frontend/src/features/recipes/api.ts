import { apiRequest } from "@/lib/api/client";
import { createCrudApi, type CrudNames } from "@/features/catalog/api";
import type { BrowseFilters } from "./browse-params";
import type {
  FavoriteRecipe,
  Recipe,
  RecipeDetails,
  RecipePage,
  RecipeIngredient,
  RecipeStep,
  RecipeTool
} from "@/lib/api/types";

export type RecipeInput = {
  title: string;
  description: string;
  imageUrl: string;
  preparationTimeMinutes: number;
  cookingTimeMinutes: number;
  servings: number;
  categoryId: number;
};

/** One page of recipes for the browse page; see browse-params.ts for the filters. */
export function browseRecipes(filters: BrowseFilters, pageSize = 12, signal?: AbortSignal) {
  const params = new URLSearchParams({ page: String(filters.page), pageSize: String(pageSize), sort: filters.sort });
  if (filters.search) params.set("search", filters.search);
  if (filters.categoryId) params.set("categoryId", String(filters.categoryId));
  if (filters.maxTotalMinutes) params.set("maxTotalMinutes", String(filters.maxTotalMinutes));

  return apiRequest<RecipePage>(`/api/recipe/browse?${params}`, {
    signal,
    fallbackError: "The recipes could not be loaded."
  });
}

export const recipeNames: CrudNames = { singular: "Recipe", plural: "Recipes" };
export const recipeApi = createCrudApi<Recipe, RecipeInput>("/api/recipe", recipeNames);

const recipePath = (recipeId: number) => `/api/recipe/${recipeId}`;

export type RecipeIngredientInput = { ingredientId: number; unitId: number; quantity: number };

export const recipeIngredientApi = {
  list: (recipeId: number) =>
    apiRequest<RecipeIngredient[]>(`${recipePath(recipeId)}/ingredients`, {
      fallbackError: "Recipe ingredients could not be loaded."
    }),
  add: (recipeId: number, input: RecipeIngredientInput) =>
    apiRequest<RecipeIngredient>(`${recipePath(recipeId)}/ingredients`, {
      method: "POST",
      body: input,
      auth: "required",
      fallbackError: "Recipe ingredient could not be added."
    }),
  remove: (recipeId: number, recipeIngredientId: number) =>
    apiRequest<unknown>(`${recipePath(recipeId)}/ingredients/${recipeIngredientId}`, {
      method: "DELETE",
      auth: "required",
      fallbackError: "Recipe ingredient could not be deleted."
    })
};

export type RecipeStepInput = { stepNumber: number; instruction: string };

export const recipeStepApi = {
  list: async (recipeId: number) => {
    const steps = await apiRequest<RecipeStep[]>(`${recipePath(recipeId)}/steps`, {
      fallbackError: "Recipe steps could not be loaded."
    });
    return [...steps].sort((first, second) => first.stepNumber - second.stepNumber);
  },
  save: (recipeId: number, stepId: number | null, input: RecipeStepInput) =>
    apiRequest<RecipeStep>(`${recipePath(recipeId)}/steps${stepId === null ? "" : `/${stepId}`}`, {
      method: stepId === null ? "POST" : "PUT",
      body: input,
      auth: "required",
      fallbackError: "Recipe step could not be saved."
    }),
  remove: (recipeId: number, stepId: number) =>
    apiRequest<unknown>(`${recipePath(recipeId)}/steps/${stepId}`, {
      method: "DELETE",
      auth: "required",
      fallbackError: "Recipe step could not be deleted."
    })
};

export const recipeToolApi = {
  list: async (recipeId: number) => {
    const tools = await apiRequest<RecipeTool[]>(`${recipePath(recipeId)}/tools`, {
      fallbackError: "Recipe tools could not be loaded."
    });
    return [...tools].sort((first, second) => first.name.localeCompare(second.name));
  },
  save: (recipeId: number, toolId: number | null, name: string) =>
    apiRequest<RecipeTool>(`${recipePath(recipeId)}/tools${toolId === null ? "" : `/${toolId}`}`, {
      method: toolId === null ? "POST" : "PUT",
      body: { name },
      auth: "required",
      fallbackError: "Recipe tool could not be saved."
    }),
  remove: (recipeId: number, toolId: number) =>
    apiRequest<unknown>(`${recipePath(recipeId)}/tools/${toolId}`, {
      method: "DELETE",
      auth: "required",
      fallbackError: "Recipe tool could not be deleted."
    })
};

export type RecipeSearch = { search?: string; categoryId?: number | null };

export function searchRecipes({ search, categoryId }: RecipeSearch = {}) {
  const query = new URLSearchParams();
  const text = search?.trim();

  if (text) {
    query.set("search", text);
  }

  if (categoryId) {
    query.set("categoryId", String(categoryId));
  }

  const queryString = query.toString();
  return apiRequest<Recipe[]>(`/api/recipe${queryString ? `?${queryString}` : ""}`, {
    fallbackError: "Failed to load recipes."
  });
}

export const recipeDetailsApi = {
  get: (recipeId: number | string) =>
    apiRequest<RecipeDetails>(`/api/recipe/${recipeId}/details`, { fallbackError: "Recipe details could not be loaded." }),
  /** The recipe with ingredient quantities recalculated for the given servings. */
  preview: (recipeId: number | string, servings: number) =>
    apiRequest<RecipeDetails>(`/api/recipe/${recipeId}/preview?servings=${servings}`, {
      fallbackError: "Ingredient quantities could not be updated."
    })
};

export const favoriteApi = {
  mine: () =>
    apiRequest<FavoriteRecipe[]>("/api/favoriterecipe/my", {
      auth: "required",
      fallbackError: "Favorite recipes could not be loaded."
    }),
  add: (recipeId: number) =>
    apiRequest<unknown>(`/api/favoriterecipe/${recipeId}`, {
      method: "POST",
      auth: "required",
      fallbackError: "Recipe could not be added to favorites."
    }),
  remove: (recipeId: number) =>
    apiRequest<unknown>(`/api/favoriterecipe/${recipeId}`, {
      method: "DELETE",
      auth: "required",
      fallbackError: "Recipe could not be removed from favorites."
    })
};
