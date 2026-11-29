import { apiRequest } from "@/lib/api/client";
import type { Category, Ingredient, IngredientCategory, Unit } from "@/lib/api/types";

/** List, create, update and delete for one kind of item. */
export type CrudApi<T, TInput> = {
  list: () => Promise<T[]>;
  create: (input: TInput) => Promise<T>;
  update: (id: number, input: TInput) => Promise<T>;
  remove: (id: number) => Promise<unknown>;
};

export type CrudNames = {
  /** For example "Ingredient category". */
  singular: string;
  /** For example "Ingredient categories". */
  plural: string;
};

export function createCrudApi<T, TInput>(path: string, names: CrudNames): CrudApi<T, TInput> {
  return {
    list: () => apiRequest<T[]>(path, { fallbackError: `${names.plural} could not be loaded.` }),
    create: (input) =>
      apiRequest<T>(path, {
        method: "POST",
        body: input,
        auth: "required",
        fallbackError: `${names.singular} could not be saved.`
      }),
    update: (id, input) =>
      apiRequest<T>(`${path}/${id}`, {
        method: "PUT",
        body: input,
        auth: "required",
        fallbackError: `${names.singular} could not be saved.`
      }),
    remove: (id) =>
      apiRequest<unknown>(`${path}/${id}`, {
        method: "DELETE",
        auth: "required",
        fallbackError: `${names.singular} could not be deleted.`
      })
  };
}

export type CategoryInput = { name: string; description: string };
export type UnitInput = { name: string; shortName: string };
export type IngredientInput = {
  name: string;
  description: string;
  imageUrl: string;
  ingredientCategoryId: number;
};

export const categoryNames: CrudNames = { singular: "Category", plural: "Categories" };
export const ingredientCategoryNames: CrudNames = { singular: "Ingredient category", plural: "Ingredient categories" };
export const unitNames: CrudNames = { singular: "Unit", plural: "Units" };
export const ingredientNames: CrudNames = { singular: "Ingredient", plural: "Ingredients" };

export const categoryApi = createCrudApi<Category, CategoryInput>("/api/category", categoryNames);
export const ingredientCategoryApi = createCrudApi<IngredientCategory, CategoryInput>(
  "/api/ingredientcategory",
  ingredientCategoryNames
);
export const unitApi = createCrudApi<Unit, UnitInput>("/api/unit", unitNames);
export const ingredientApi = createCrudApi<Ingredient, IngredientInput>("/api/ingredient", ingredientNames);
