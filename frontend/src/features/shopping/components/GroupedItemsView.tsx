"use client";

import { DataState } from "@/components/ui/States";
import { useAsyncList } from "@/lib/use-async-list";
import { shoppingApi } from "../api";
import { formatItemAmount, getItemName, visibleItems } from "../format";

type GroupedItemsViewProps = {
  shoppingListId: number;
  hideCompleted: boolean;
};

/** The list's items grouped by ingredient category. Give it a new key to reload it. */
export default function GroupedItemsView({ shoppingListId, hideCompleted }: GroupedItemsViewProps) {
  const groups = useAsyncList(() => shoppingApi.grouped(shoppingListId), "The grouped view could not be loaded.");
  const shownGroups = groups.items
    .map((group) => ({ ...group, items: visibleItems(group.items, hideCompleted) }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 p-4">
      <h3 className="font-semibold text-emerald-900">Grouped View</h3>

      <div className="mt-3">
        <DataState
          variant="inline"
          isLoading={groups.isLoading}
          error={groups.error}
          onRetry={() => void groups.reload()}
          isEmpty={shownGroups.length === 0}
          loadingLabel="Loading grouped items..."
          errorTitle="The grouped view could not be loaded"
          emptyTitle="Nothing to group"
          emptyDescription={hideCompleted ? "Every item is checked, and checked items are hidden." : "This list has no items yet."}
        >
          <div className="space-y-4">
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
        </DataState>
      </div>
    </div>
  );
}
