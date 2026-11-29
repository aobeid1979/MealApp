import { apiRequest } from "@/lib/api/client";
import type { ShoppingList, ShoppingListGroup, ShoppingListItem } from "@/lib/api/types";

export type NewShoppingListItem =
  | { ingredientId: number; quantity?: number; unitId?: number }
  | { customName: string; quantity?: number; unitId?: number };

export type ShoppingListItemChanges = { quantity: number | null; unitId: number | null };

const listPath = (shoppingListId: number) => `/api/shoppinglist/${shoppingListId}`;
const itemPath = (itemId: number) => `/api/shoppinglist/items/${itemId}`;

export const shoppingApi = {
  myLists: () =>
    apiRequest<ShoppingList[]>("/api/shoppinglist/my", { auth: "required", fallbackError: "Shopping lists could not be loaded." }),
  grouped: (shoppingListId: number) =>
    apiRequest<ShoppingListGroup[]>(`${listPath(shoppingListId)}/grouped`, {
      auth: "required",
      fallbackError: "Grouped shopping list could not be loaded."
    }),
  rename: (shoppingListId: number, name: string) =>
    apiRequest<ShoppingList>(listPath(shoppingListId), {
      method: "PUT",
      body: { name },
      auth: "required",
      fallbackError: "Shopping list could not be renamed."
    }),
  deleteList: (shoppingListId: number) =>
    apiRequest<unknown>(listPath(shoppingListId), {
      method: "DELETE",
      auth: "required",
      fallbackError: "Shopping list could not be deleted."
    }),
  clearChecked: (shoppingListId: number) =>
    apiRequest<unknown>(`${listPath(shoppingListId)}/checked-items`, {
      method: "DELETE",
      auth: "required",
      fallbackError: "Checked items could not be cleared."
    }),
  clearItems: (shoppingListId: number) =>
    apiRequest<unknown>(`${listPath(shoppingListId)}/items`, {
      method: "DELETE",
      auth: "required",
      fallbackError: "Shopping list could not be cleared."
    }),
  setAllChecked: (shoppingListId: number, isChecked: boolean) =>
    apiRequest<ShoppingList>(`${listPath(shoppingListId)}/items/check-state`, {
      method: "PATCH",
      body: { isChecked },
      auth: "required",
      fallbackError: "Shopping list items could not be updated."
    }),
  addItem: (shoppingListId: number, item: NewShoppingListItem) =>
    apiRequest<ShoppingListItem>(`${listPath(shoppingListId)}/items`, {
      method: "POST",
      body: item,
      auth: "required",
      fallbackError: "Shopping list item could not be added."
    }),
  toggleItem: (itemId: number) =>
    apiRequest<ShoppingListItem>(`${itemPath(itemId)}/toggle`, {
      method: "PATCH",
      auth: "required",
      fallbackError: "Shopping list item could not be updated."
    }),
  updateItem: (itemId: number, changes: ShoppingListItemChanges) =>
    apiRequest<ShoppingListItem>(itemPath(itemId), {
      method: "PUT",
      body: changes,
      auth: "required",
      fallbackError: "Shopping list item could not be updated."
    }),
  deleteItem: (itemId: number) =>
    apiRequest<unknown>(itemPath(itemId), {
      method: "DELETE",
      auth: "required",
      fallbackError: "Shopping list item could not be deleted."
    })
};
