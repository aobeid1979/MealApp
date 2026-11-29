"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getRole, getValidToken, setRedirectPath } from "@/lib/auth";
import { Account, accountRequest } from "@/lib/account";

type ShoppingList = {
  id: number;
  name: string;
  createdAt: string;
  items: ShoppingListItem[];
};

type ShoppingListItem = {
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

type ShoppingListGroup = {
  categoryId: number | null;
  categoryName: string | null;
  items: ShoppingListItem[];
};

type Ingredient = {
  id: number;
  name: string;
  ingredientCategoryName: string | null;
};

type Unit = {
  id: number;
  name: string;
  shortName: string;
};

type ApiResponse<T> = {
  isSuccess: boolean;
  result: T;
  errorMessages: string[];
  statusCode: number;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export default function ShoppingListPage() {
  const router = useRouter();
  const pathname = usePathname();
  const [shoppingLists, setShoppingLists] = useState<ShoppingList[]>([]);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editQuantity, setEditQuantity] = useState("");
  const [editUnitId, setEditUnitId] = useState("");
  const [renamingListId, setRenamingListId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [groupedShoppingListId, setGroupedShoppingListId] = useState<number | null>(null);
  const [groupedItems, setGroupedItems] = useState<ShoppingListGroup[]>([]);
  const [isLoadingGroupedItems, setIsLoadingGroupedItems] = useState(false);
  const [addItemName, setAddItemName] = useState("");
  const [addQuantity, setAddQuantity] = useState("");
  const [addUnitId, setAddUnitId] = useState("");
  const [isAddingItemToListId, setIsAddingItemToListId] = useState<number | null>(null);
  const [isClearingListId, setIsClearingListId] = useState<number | null>(null);

  useEffect(() => {
    async function fetchShoppingLists() {
      const token = getValidToken();
      const role = getRole();

      if (!token) {
        setRedirectPath(pathname);
        router.push("/login");
        return;
      }

      if (role !== "User" && role !== "Admin") {
        router.push("/");
        return;
      }

      try {
        const [loadedShoppingLists, loadedIngredients, loadedUnits, account] = await Promise.all([
          loadShoppingLists(),
          loadIngredients(),
          loadUnits(),
          accountRequest<Account>()
        ]);

        setShoppingLists(loadedShoppingLists);
        setIngredients(loadedIngredients);
        setUnits(loadedUnits);
        setHideCompleted(account.preferences.hideCompletedShoppingItems);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Shopping lists could not be loaded."
        );
      } finally {
        setIsLoading(false);
      }
    }

    fetchShoppingLists();
  }, [pathname, router]);

  async function handleToggleItem(itemId: number) {
    setMessage(null);

    try {
      const token = getValidToken();

      if (!token) {
        throw new Error("Login token was not found.");
      }

      const response = await fetch(
        `${API_URL}/api/shoppinglist/items/${itemId}/toggle`,
        {
          method: "PATCH",
          headers: {
            Authorization: "Bearer " + token
          }
        }
      );

      const data = (await response.json()) as ApiResponse<ShoppingListItem>;

      if (!data.isSuccess || !response.ok) {
        throw new Error(
          data.errorMessages?.[0] ?? "Shopping list item could not be updated."
        );
      }

      setShoppingLists((currentShoppingLists) =>
        currentShoppingLists.map((shoppingList) => ({
          ...shoppingList,
          items: shoppingList.items.map((item) =>
            item.id === itemId ? data.result : item
          )
        }))
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Shopping list item could not be updated."
      );
    }
  }

  function startEditingItem(item: ShoppingListItem) {
    setMessage(null);
    setEditingItemId(item.id);
    setEditQuantity(item.quantity?.toString() ?? "");
    setEditUnitId(item.unitId?.toString() ?? "");
  }

  async function refreshShoppingLists() {
    setShoppingLists(await loadShoppingLists());
  }

  async function handleUpdateItem(itemId: number) {
    setMessage(null);

    try {
      const token = getValidToken();

      if (!token) {
        throw new Error("Login token was not found.");
      }

      const response = await fetch(
        `${API_URL}/api/shoppinglist/items/${itemId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token
          },
          body: JSON.stringify({
            quantity: editQuantity ? Number(editQuantity) : null,
            unitId: editUnitId ? Number(editUnitId) : null
          })
        }
      );

      const data = (await response.json()) as ApiResponse<ShoppingListItem>;

      if (!data.isSuccess || !response.ok) {
        throw new Error(
          data.errorMessages?.[0] ?? "Shopping list item could not be updated."
        );
      }

      setEditingItemId(null);
      setEditQuantity("");
      setEditUnitId("");
      await refreshShoppingLists();
      setMessage("Shopping list item updated.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Shopping list item could not be updated."
      );
    }
  }

  async function handleDeleteItem(itemId: number) {
    setMessage(null);

    try {
      const token = getValidToken();

      if (!token) {
        throw new Error("Login token was not found.");
      }

      const response = await fetch(
        `${API_URL}/api/shoppinglist/items/${itemId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: "Bearer " + token
          }
        }
      );

      const data = (await response.json()) as ApiResponse<unknown>;

      if (!data.isSuccess || !response.ok) {
        throw new Error(
          data.errorMessages?.[0] ?? "Shopping list item could not be deleted."
        );
      }

      await refreshShoppingLists();
      setMessage("Shopping list item deleted.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Shopping list item could not be deleted."
      );
    }
  }

  async function handleGroupedView(shoppingListId: number) {
    setMessage(null);
    setIsLoadingGroupedItems(true);

    try {
      const token = getValidToken();

      if (!token) {
        throw new Error("Login token was not found.");
      }

      const response = await fetch(
        `${API_URL}/api/shoppinglist/${shoppingListId}/grouped`,
        {
          headers: {
            Authorization: "Bearer " + token
          }
        }
      );

      const data = (await response.json()) as ApiResponse<ShoppingListGroup[]>;

      if (!data.isSuccess || !response.ok) {
        throw new Error(
          data.errorMessages?.[0] ?? "Grouped shopping list could not be loaded."
        );
      }

      setGroupedShoppingListId(shoppingListId);
      setGroupedItems(data.result);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Grouped shopping list could not be loaded."
      );
    } finally {
      setIsLoadingGroupedItems(false);
    }
  }

  function startRenamingList(shoppingList: ShoppingList) {
    setMessage(null);
    setRenamingListId(shoppingList.id);
    setRenameValue(shoppingList.name);
  }

  async function handleRenameList(shoppingListId: number) {
    setMessage(null);

    try {
      const token = getValidToken();

      if (!token) {
        throw new Error("Login token was not found.");
      }

      const response = await fetch(
        `${API_URL}/api/shoppinglist/${shoppingListId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token
          },
          body: JSON.stringify({
            name: renameValue
          })
        }
      );

      const data = (await response.json()) as ApiResponse<ShoppingList>;

      if (!data.isSuccess || !response.ok) {
        throw new Error(data.errorMessages?.[0] ?? "Shopping list could not be renamed.");
      }

      setRenamingListId(null);
      setRenameValue("");
      await refreshShoppingLists();
      setMessage("Shopping list renamed.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Shopping list could not be renamed."
      );
    }
  }

  async function handleDeleteList(shoppingListId: number) {
    setMessage(null);

    try {
      const token = getValidToken();

      if (!token) {
        throw new Error("Login token was not found.");
      }

      const response = await fetch(
        `${API_URL}/api/shoppinglist/${shoppingListId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: "Bearer " + token
          }
        }
      );

      const data = (await response.json()) as ApiResponse<unknown>;

      if (!data.isSuccess || !response.ok) {
        throw new Error(data.errorMessages?.[0] ?? "Shopping list could not be deleted.");
      }

      if (groupedShoppingListId === shoppingListId) {
        setGroupedShoppingListId(null);
        setGroupedItems([]);
      }

      await refreshShoppingLists();
      setMessage("Shopping list deleted.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Shopping list could not be deleted."
      );
    }
  }

  async function handleClearCheckedItems(shoppingListId: number) {
    setMessage(null);

    try {
      const token = getValidToken();

      if (!token) {
        throw new Error("Login token was not found.");
      }

      const response = await fetch(
        `${API_URL}/api/shoppinglist/${shoppingListId}/checked-items`,
        {
          method: "DELETE",
          headers: {
            Authorization: "Bearer " + token
          }
        }
      );

      const data = (await response.json()) as ApiResponse<unknown>;

      if (!data.isSuccess || !response.ok) {
        throw new Error(
          data.errorMessages?.[0] ?? "Checked items could not be cleared."
        );
      }

      await refreshShoppingLists();
      setMessage("Checked items cleared.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Checked items could not be cleared."
      );
    }
  }

  async function handleSetAllItemsChecked(shoppingListId: number, isChecked: boolean) {
    setMessage(null);

    try {
      const token = getValidToken();

      if (!token) {
        throw new Error("Login token was not found.");
      }

      const response = await fetch(
        `${API_URL}/api/shoppinglist/${shoppingListId}/items/check-state`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token
          },
          body: JSON.stringify({
            isChecked
          })
        }
      );

      const data = (await response.json()) as ApiResponse<ShoppingList>;

      if (!data.isSuccess || !response.ok) {
        throw new Error(
          data.errorMessages?.[0] ?? "Shopping list items could not be updated."
        );
      }

      await refreshShoppingLists();
      setMessage(isChecked ? "All items checked." : "All items unchecked.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Shopping list items could not be updated."
      );
    }
  }

  async function handleAddItem(shoppingListId: number) {
    setMessage(null);
    setIsAddingItemToListId(shoppingListId);

    try {
      const token = getValidToken();

      if (!token) {
        throw new Error("Login token was not found.");
      }

      const itemName = addItemName.trim();

      if (!itemName) {
        throw new Error("Item name is required.");
      }

      const matchingIngredient = findMatchingIngredient(ingredients, itemName);
      const requestBody = {
        ...(matchingIngredient
          ? { ingredientId: matchingIngredient.id }
          : { customName: itemName }),
        ...(addQuantity ? { quantity: Number(addQuantity) } : {}),
        ...(addUnitId ? { unitId: Number(addUnitId) } : {})
      };

      const response = await fetch(`${API_URL}/api/shoppinglist/${shoppingListId}/items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token
        },
        body: JSON.stringify(requestBody)
      });

      const data = (await response.json()) as ApiResponse<ShoppingListItem>;

      if (!data.isSuccess || !response.ok) {
        throw new Error(data.errorMessages?.[0] ?? "Shopping list item could not be added.");
      }

      setAddItemName("");
      setAddQuantity("");
      setAddUnitId("");
      await refreshShoppingLists();
      setMessage("Shopping list item added.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Shopping list item could not be added."
      );
    } finally {
      setIsAddingItemToListId(null);
    }
  }

  async function handleClearListItems(shoppingListId: number) {
    setMessage(null);

    const confirmed = window.confirm("Clear all items from this shopping list?");

    if (!confirmed) {
      return;
    }

    setIsClearingListId(shoppingListId);

    try {
      const token = getValidToken();

      if (!token) {
        throw new Error("Login token was not found.");
      }

      const response = await fetch(`${API_URL}/api/shoppinglist/${shoppingListId}/items`, {
        method: "DELETE",
        headers: {
          Authorization: "Bearer " + token
        }
      });

      const data = (await response.json()) as ApiResponse<unknown>;

      if (!data.isSuccess || !response.ok) {
        throw new Error(data.errorMessages?.[0] ?? "Shopping list could not be cleared.");
      }

      if (groupedShoppingListId === shoppingListId) {
        setGroupedItems([]);
      }

      await refreshShoppingLists();
      setMessage("Shopping list cleared.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Shopping list could not be cleared."
      );
    } finally {
      setIsClearingListId(null);
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">Shopping List</p>
        <h1 className="page-title">My Shopping Lists</h1>
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={hideCompleted} onChange={event => setHideCompleted(event.target.checked)} /> Hide completed items</label>
        <p className="page-description">
          View generated shopping lists and check off items as you shop.
        </p>
      </div>

      {message && (
        <div className="status-panel">
          {message}
        </div>
      )}

      {errorMessage && (
        <div className="error-panel">
          {errorMessage}
        </div>
      )}

      {isLoading && (
        <ShoppingListLoadingState />
      )}

      {!isLoading && !errorMessage && shoppingLists.length === 0 && (
        <ShoppingListEmptyState />
      )}

      {!isLoading && !errorMessage && shoppingLists.length > 0 && (
        <div className="space-y-5">
          {shoppingLists.map((shoppingList) => (
            <article
              key={shoppingList.id}
              className="app-card p-5"
            >
              <div className="flex flex-col gap-1 border-b border-slate-100 pb-4">
                <h2 className="text-xl font-semibold tracking-normal">
                  {shoppingList.name}
                </h2>
                <p className="text-sm text-slate-600">
                  Created {formatDate(shoppingList.createdAt)}
                </p>
                <button
                  type="button"
                  onClick={() => handleGroupedView(shoppingList.id)}
                  className="secondary-button mt-3 w-fit"
                >
                  Grouped View
                </button>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => startRenamingList(shoppingList)}
                    className="secondary-button px-3 py-1 text-xs"
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllItemsChecked(shoppingList.id, true)}
                    className="secondary-button px-3 py-1 text-xs"
                  >
                    Check All
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllItemsChecked(shoppingList.id, false)}
                    className="secondary-button px-3 py-1 text-xs"
                  >
                    Uncheck All
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClearCheckedItems(shoppingList.id)}
                    className="secondary-button px-3 py-1 text-xs"
                  >
                    Clear Checked
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClearListItems(shoppingList.id)}
                    disabled={isClearingListId === shoppingList.id || shoppingList.items.length === 0}
                    className="danger-button px-3 py-1 text-xs"
                  >
                    {isClearingListId === shoppingList.id ? "Clearing..." : "Clear Shopping List"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteList(shoppingList.id)}
                    className="danger-button px-3 py-1 text-xs"
                  >
                    Delete List
                  </button>
                </div>

                {renamingListId === shoppingList.id && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                    <input
                      type="text"
                      value={renameValue}
                      onChange={(event) => setRenameValue(event.target.value)}
                      className="form-input mt-0"
                      aria-label="Shopping list name"
                    />
                    <button
                      type="button"
                      onClick={() => handleRenameList(shoppingList.id)}
                      className="primary-button px-3"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingListId(null)}
                      className="secondary-button px-3"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Add item
                </h3>
                <div className="mt-3 grid gap-3 md:grid-cols-[1.5fr_1fr_1fr_auto] md:items-end">
                  <label className="form-label">
                    Item
                    <input
                      type="text"
                      list={`shopping-list-ingredients-${shoppingList.id}`}
                      value={addItemName}
                      onChange={(event) => setAddItemName(event.target.value)}
                      className="form-input"
                      placeholder="Search ingredient or type custom item"
                    />
                    <datalist id={`shopping-list-ingredients-${shoppingList.id}`}>
                      {ingredients.map((ingredient) => (
                        <option key={ingredient.id} value={ingredient.name} />
                      ))}
                    </datalist>
                  </label>
                  <label className="form-label">
                    Quantity
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={addQuantity}
                      onChange={(event) => setAddQuantity(event.target.value)}
                      className="form-input"
                    />
                  </label>
                  <label className="form-label">
                    Unit
                    <select
                      value={addUnitId}
                      onChange={(event) => setAddUnitId(event.target.value)}
                      className="form-input"
                    >
                      <option value="">Select unit</option>
                      {units.map((unit) => (
                        <option key={unit.id} value={unit.id}>
                          {unit.name} ({unit.shortName})
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleAddItem(shoppingList.id)}
                    disabled={
                      isAddingItemToListId === shoppingList.id
                      || !addItemName.trim()
                    }
                    className="primary-button"
                  >
                    {isAddingItemToListId === shoppingList.id ? "Adding..." : "Add"}
                  </button>
                </div>
              </div>

              {groupedShoppingListId === shoppingList.id && (
                <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 p-4">
                  <h3 className="font-semibold text-emerald-900">
                    Grouped View
                  </h3>

                  {isLoadingGroupedItems && (
                    <p className="mt-3 text-sm text-emerald-800">
                      Loading grouped items...
                    </p>
                  )}

                  {!isLoadingGroupedItems && groupedItems.length === 0 && (
                    <p className="mt-3 text-sm text-emerald-800">
                      No grouped items found.
                    </p>
                  )}

                  {!isLoadingGroupedItems && groupedItems.length > 0 && (
                    <div className="mt-4 space-y-4">
                      {groupedItems.filter(group => group.items.some(item => !hideCompleted || !item.isChecked)).map((group) => (
                        <section
                          key={`${group.categoryId ?? "none"}-${group.categoryName ?? "none"}`}
                        >
                          <h4 className="text-sm font-semibold text-emerald-950">
                            {group.categoryName ?? "Custom items"}
                          </h4>
                          <ul className="mt-2 space-y-2">
                            {group.items.filter(item => !hideCompleted || !item.isChecked).map((item) => (
                              <li
                                key={item.id}
                                className="flex justify-between gap-4 text-sm text-emerald-900"
                              >
                                <span>{getShoppingListItemName(item)}</span>
                                <span>
                                  {formatShoppingListQuantity(item)}
                                  {item.unitShortName ?? item.unitName ?? ""}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </section>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {hideCompleted && shoppingList.items.length > 0 && shoppingList.items.every(item => item.isChecked) && <p className="mt-4 text-sm text-slate-600">All items are completed. Turn off “Hide completed items” to view them.</p>}
              {shoppingList.items.length === 0 ? (
                <ShoppingListItemsEmptyState />
              ) : (
                <ul className="mt-4 space-y-3">
                  {shoppingList.items.filter(item => !hideCompleted || !item.isChecked).map((item) => (
                    <li
                      key={item.id}
                      className="space-y-3 border-b border-slate-100 pb-3 text-sm last:border-b-0 last:pb-0"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <label className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={item.isChecked}
                            onChange={() => handleToggleItem(item.id)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                          />
                          <span
                            className={
                              item.isChecked
                                ? "font-medium text-slate-400 line-through"
                                : "font-medium text-slate-800"
                            }
                          >
                            {getShoppingListItemName(item)}
                          </span>
                        </label>

                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-slate-600">
                            {formatShoppingListQuantity(item)}
                            {item.unitShortName ?? item.unitName ?? ""}
                          </span>
                          <button
                            type="button"
                          onClick={() => startEditingItem(item)}
                          className="secondary-button px-3 py-1 text-xs"
                        >
                          Edit
                        </button>
                          <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="danger-button px-3 py-1 text-xs"
                        >
                            Delete
                          </button>
                        </div>
                      </div>

                      {editingItemId === item.id && (
                        <div className="grid gap-3 rounded-md bg-slate-50 p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={editQuantity}
                            onChange={(event) =>
                              setEditQuantity(event.target.value)
                            }
                            className="form-input mt-0"
                            aria-label="Quantity"
                          />
                          <input
                            type="number"
                            min="1"
                            value={editUnitId}
                            onChange={(event) => setEditUnitId(event.target.value)}
                            className="form-input mt-0"
                            aria-label="Unit id"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateItem(item.id)}
                            className="primary-button px-3"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingItemId(null)}
                            className="secondary-button px-3"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function ShoppingListLoadingState() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-600" />
        <p className="mt-4 text-center text-sm font-medium text-slate-700">
          Loading shopping lists...
        </p>
        <div className="mt-6 space-y-3">
          <div className="h-4 animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

function ShoppingListEmptyState() {
  return (
    <div className="flex min-h-[35vh] items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
      <div className="max-w-md">
        <h2 className="text-xl font-semibold text-slate-900">
          No shopping lists yet.
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Items appear here after you add meals to your meal plan and generate a shopping list.
        </p>
        <Link href="/meal-plan" className="primary-button mt-6 inline-flex">
          Go to Meal Plan
        </Link>
      </div>
    </div>
  );
}

function ShoppingListItemsEmptyState() {
  return (
    <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
      <h3 className="text-base font-semibold text-slate-900">
        This shopping list has no items.
      </h3>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Items appear after adding meals to your meal plan, generating a list, or adding a custom item above.
      </p>
      <Link href="/meal-plan" className="secondary-button mt-5 inline-flex">
        View Meal Plan
      </Link>
    </div>
  );
}

async function loadShoppingLists() {
  const token = getValidToken();

  if (!token) {
    throw new Error("Login token was not found.");
  }

  const response = await fetch(`${API_URL}/api/shoppinglist/my`, {
    headers: {
      Authorization: "Bearer " + token
    }
  });

  const data = (await response.json()) as ApiResponse<ShoppingList[]>;

  if (!data.isSuccess || !response.ok) {
    throw new Error(
      data.errorMessages?.[0] ?? "Shopping lists could not be loaded."
    );
  }

  return data.result;
}

async function loadIngredients() {
  const response = await fetch(`${API_URL}/api/ingredient`);
  const data = (await response.json()) as ApiResponse<Ingredient[]>;

  if (!data.isSuccess || !response.ok) {
    throw new Error(data.errorMessages?.[0] ?? "Ingredients could not be loaded.");
  }

  return data.result;
}

async function loadUnits() {
  const response = await fetch(`${API_URL}/api/unit`);
  const data = (await response.json()) as ApiResponse<Unit[]>;

  if (!data.isSuccess || !response.ok) {
    throw new Error(data.errorMessages?.[0] ?? "Units could not be loaded.");
  }

  return data.result;
}

function findMatchingIngredient(ingredients: Ingredient[], itemName: string) {
  return ingredients.find(
    (ingredient) => ingredient.name.toLowerCase() === itemName.trim().toLowerCase()
  );
}

function getShoppingListItemName(item: ShoppingListItem) {
  return item.itemName ?? item.ingredientName ?? item.customName ?? "Item";
}

function formatShoppingListQuantity(item: ShoppingListItem) {
  return item.quantity === null || item.quantity === undefined
    ? ""
    : `${item.quantity} `;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(new Date(value));
}
