import { apiRequest } from "@/lib/api/client";
import type { MealPlanItem } from "@/lib/api/types";

export type MealPlanInput = { recipeId: number; servings: number; plannedDate: string };

const rangeQuery = (from: string, to: string) =>
  `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;

export const mealPlanApi = {
  mine: () => apiRequest<MealPlanItem[]>("/api/mealplan/my", { auth: "required", fallbackError: "Meal plan could not be loaded." }),
  inRange: (from: string, to: string) =>
    apiRequest<MealPlanItem[]>(`/api/mealplan/my/range?${rangeQuery(from, to)}`, {
      auth: "required",
      fallbackError: "Meal plan range could not be loaded."
    }),
  clearRange: (from: string, to: string) =>
    apiRequest<unknown>(`/api/mealplan/my/range?${rangeQuery(from, to)}`, {
      method: "DELETE",
      auth: "required",
      fallbackError: "Meal plan range could not be cleared."
    }),
  add: (input: MealPlanInput) =>
    apiRequest<MealPlanItem>("/api/mealplan", {
      method: "POST",
      body: input,
      auth: "required",
      fallbackError: "Recipe could not be added to your meal plan."
    }),
  update: (id: number, input: MealPlanInput) =>
    apiRequest<MealPlanItem>(`/api/mealplan/${id}`, {
      method: "PUT",
      body: input,
      auth: "required",
      fallbackError: "Meal plan item could not be updated."
    }),
  remove: (id: number) =>
    apiRequest<unknown>(`/api/mealplan/${id}`, {
      method: "DELETE",
      auth: "required",
      fallbackError: "Meal plan item could not be removed."
    }),
  generateShoppingList: () =>
    apiRequest<unknown>("/api/shoppinglist/generate", {
      method: "POST",
      auth: "required",
      fallbackError: "Shopping list could not be generated."
    })
};
