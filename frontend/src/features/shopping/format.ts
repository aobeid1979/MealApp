import type { Ingredient, ShoppingListItem } from "@/lib/api/types";

export function getItemName(item: ShoppingListItem) {
  return item.itemName ?? item.ingredientName ?? item.customName ?? "Item";
}

/** For example "2 dl", or "" when the item has no quantity. */
export function formatItemAmount(item: ShoppingListItem) {
  const quantity = item.quantity === null || item.quantity === undefined ? "" : `${item.quantity} `;
  return `${quantity}${item.unitShortName ?? item.unitName ?? ""}`;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "numeric" }).format(new Date(value));
}

/** The ingredient whose name matches what the user typed, ignoring case and spaces around it. */
export function findMatchingIngredient(ingredients: Ingredient[], itemName: string) {
  const wanted = itemName.trim().toLowerCase();
  return ingredients.find((ingredient) => ingredient.name.toLowerCase() === wanted);
}

export function visibleItems(items: ShoppingListItem[], hideCompleted: boolean) {
  return hideCompleted ? items.filter((item) => !item.isChecked) : items;
}
