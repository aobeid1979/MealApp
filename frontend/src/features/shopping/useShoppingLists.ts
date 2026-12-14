"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@/lib/api/client";
import type { Ingredient, ShoppingList, Unit } from "@/lib/api/types";
import { useFeedback } from "@/lib/use-feedback";
import { ingredientApi, unitApi } from "@/features/catalog/api";
import { accountRequest, type Account } from "@/features/account/api";
import { shoppingApi, type NewShoppingListItem, type ShoppingListItemChanges } from "./api";
import { findMatchingIngredient } from "./format";

/** The user's shopping lists plus every action the shopping-list screen offers. */
export function useShoppingLists() {
  const feedback = useFeedback();
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { fail, succeed } = feedback;
  const latestLoad = useRef(0);

  // Loads the lists together with what the add-item form needs; only the newest load may change the state.
  const load = useCallback(async () => {
    const request = ++latestLoad.current;
    setIsLoading(true);
    setLoadError(null);

    try {
      const [loadedLists, loadedIngredients, loadedUnits, account] = await Promise.all([
        shoppingApi.myLists(),
        ingredientApi.list(),
        unitApi.list(),
        accountRequest<Account>()
      ]);

      if (request === latestLoad.current) {
        setLists(loadedLists);
        setIngredients(loadedIngredients);
        setUnits(loadedUnits);
        setHideCompleted(account.preferences.hideCompletedShoppingItems);
      }
    } catch (error) {
      if (request === latestLoad.current) {
        setLoadError(getErrorMessage(error, "Your shopping lists could not be loaded."));
      }
    } finally {
      if (request === latestLoad.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const requests = latestLoad;
    // Runs once when the screen opens; the state updates happen after the requests finish.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();

    return () => {
      // Ignore answers that arrive after the screen is gone.
      requests.current++;
    };
  }, [load]);

  const refresh = useCallback(async () => setLists(await shoppingApi.myLists()), []);

  // Runs one change, refreshes the lists and shows the outcome.
  const run = useCallback(
    async (action: () => Promise<unknown>, success: string, failure: string) => {
      try {
        await action();
        await refresh();
        succeed(success);
        return true;
      } catch (error) {
        fail(error, failure);
        return false;
      }
    },
    [fail, refresh, succeed]
  );

  const toggleItem = useCallback(
    async (itemId: number) => {
      try {
        const updated = await shoppingApi.toggleItem(itemId);
        setLists((current) =>
          current.map((list) => ({ ...list, items: list.items.map((item) => (item.id === itemId ? updated : item)) }))
        );
      } catch (error) {
        fail(error, "Shopping list item could not be updated.");
      }
    },
    [fail]
  );

  const addItem = useCallback(
    (shoppingListId: number, name: string, quantity: string, unitId: string) => {
      // The form checks the name before it calls this.
      const itemName = name.trim();

      const match = findMatchingIngredient(ingredients, itemName);
      const amount = {
        ...(quantity ? { quantity: Number(quantity) } : {}),
        ...(unitId ? { unitId: Number(unitId) } : {})
      };
      const item: NewShoppingListItem = match ? { ingredientId: match.id, ...amount } : { customName: itemName, ...amount };

      return run(() => shoppingApi.addItem(shoppingListId, item), "Item added.", "Shopping list item could not be added.");
    },
    [ingredients, run]
  );

  return {
    lists,
    ingredients,
    units,
    hideCompleted,
    setHideCompleted,
    isLoading,
    loadError,
    reload: load,
    toggleItem,
    addItem,
    updateItem: (itemId: number, changes: ShoppingListItemChanges) =>
      run(() => shoppingApi.updateItem(itemId, changes), "Item updated.", "Shopping list item could not be updated."),
    deleteItem: (itemId: number) =>
      run(() => shoppingApi.deleteItem(itemId), "Item deleted.", "Shopping list item could not be deleted."),
    renameList: (shoppingListId: number, name: string) =>
      run(() => shoppingApi.rename(shoppingListId, name), "Shopping list renamed.", "Shopping list could not be renamed."),
    deleteList: (shoppingListId: number) =>
      run(() => shoppingApi.deleteList(shoppingListId), "Shopping list deleted.", "Shopping list could not be deleted."),
    clearChecked: (shoppingListId: number) =>
      run(() => shoppingApi.clearChecked(shoppingListId), "Checked items cleared.", "Checked items could not be cleared."),
    clearItems: (shoppingListId: number) =>
      run(() => shoppingApi.clearItems(shoppingListId), "Shopping list cleared.", "Shopping list could not be cleared."),
    setAllChecked: (shoppingListId: number, isChecked: boolean) =>
      run(
        () => shoppingApi.setAllChecked(shoppingListId, isChecked),
        isChecked ? "All items checked." : "All items unchecked.",
        "Shopping list items could not be updated."
      )
  };
}

export type ShoppingListsState = ReturnType<typeof useShoppingLists>;
