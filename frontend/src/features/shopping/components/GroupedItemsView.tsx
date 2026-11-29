"use client";

import { useAsyncList } from "@/lib/use-async-list";
import { shoppingApi } from "../api";
import { formatItemAmount, getItemName, visibleItems } from "../format";

type GroupedItemsViewProps = {
  shoppingListId: number;
  hideCompleted: boolean;
  onError: (error: unknown) => void;
};

/** The list's items grouped by ingredient category. Give it a new key to reload it. */
export default function GroupedItemsView({ shoppingListId, hideCompleted, onError }: GroupedItemsViewProps) {
  const groups = useAsyncList(() => shoppingApi.grouped(shoppingListId), onError);
  const shownGroups = groups.items
    .map((group) => ({ ...group, items: visibleItems(group.items, hideCompleted) }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 p-4">
      <h3 className="font-semibold text-emerald-900">Grouped View</h3>

      {groups.isLoading ? (
        <p className="mt-3 text-sm text-emerald-800">Loading grouped items...</p>
      ) : shownGroups.length === 0 ? (
        <p className="mt-3 text-sm text-emerald-800">No grouped items found.</p>
      ) : (
        <div className="mt-4 space-y-4">
          {shownGroups.map((group) => (
            <section key={`${group.categoryId ?? "none"}-${group.categoryName ?? "none"}`}>
              <h4 className="text-sm font-semibold text-emerald-950">{group.categoryName ?? "Custom items"}</h4>
              <ul className="mt-2 space-y-2">
                {group.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-4 text-sm text-emerald-900">
                    <span>{getItemName(item)}</span>
                    <span>{formatItemAmount(item)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
