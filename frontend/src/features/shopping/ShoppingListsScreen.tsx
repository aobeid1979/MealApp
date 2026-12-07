"use client";

import Notice from "@/components/ui/Notice";
import { NoShoppingLists, ShoppingListsLoading } from "./components/EmptyStates";
import ShoppingListCard from "./components/ShoppingListCard";
import { useShoppingLists } from "./useShoppingLists";
import PageHeader from "@/components/ui/PageHeader";
import { CheckboxField } from "@/components/ui/Field";

export default function ShoppingListsScreen() {
  const state = useShoppingLists();

  return (
    <section className="page-section">
      <PageHeader
        eyebrow="Shopping List"
        title="My Shopping Lists"
        description="View generated shopping lists and check off items as you shop."
        actions={
          <CheckboxField
            label="Hide completed items"
            checked={state.hideCompleted}
            onChange={(event) => state.setHideCompleted(event.target.checked)}
          />
        }
      />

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
