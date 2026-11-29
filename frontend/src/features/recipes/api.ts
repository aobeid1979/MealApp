import { apiRequest } from "@/lib/api/client";
import { createCrudApi, type CrudNames } from "@/features/catalog/api";
import type { Recipe, RecipeIngredient, RecipeStep, RecipeTool } from "@/lib/api/types";

export type RecipeInput = {
  title: string;
  description: string;
  imageUrl: string;
  preparationTimeMinutes: number;
  cookingTimeMinutes: number;
  servings: number;
  categoryId: number;
};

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
