"use client";

import Notice from "@/components/ui/Notice";
import { NoShoppingLists, ShoppingListsLoading } from "./components/EmptyStates";
import ShoppingListCard from "./components/ShoppingListCard";
import { useShoppingLists } from "./useShoppingLists";

export default function ShoppingListsScreen() {
  const state = useShoppingLists();

  return (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">Shopping List</p>
        <h1 className="page-title">My Shopping Lists</h1>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={state.hideCompleted} onChange={(event) => state.setHideCompleted(event.target.checked)} />
          Hide completed items
        </label>
        <p className="page-description">View generated shopping lists and check off items as you shop.</p>
      </div>

      <Notice message={state.feedback.message} tone="success" />
      <Notice message={state.feedback.errorMessage} tone="error" />
      <Notice message={state.loadError} tone="error" />

      {state.isLoading ? (
        <ShoppingListsLoading />
      ) : state.loadError ? null : state.lists.length === 0 ? (
        <NoShoppingLists />
      ) : (
        <div className="space-y-5">
          {state.lists.map((list) => (
            <ShoppingListCard key={list.id} list={list} state={state} />
          ))}
        </div>
      )}
    </section>
  );
}
