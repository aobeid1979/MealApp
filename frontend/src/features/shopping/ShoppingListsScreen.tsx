"use client";

import { ButtonLink } from "@/components/ui/Button";
import { DataState } from "@/components/ui/States";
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

      <DataState
        isLoading={state.isLoading}
        error={state.loadError}
        onRetry={() => void state.reload()}
        isEmpty={state.lists.length === 0}
        loadingLabel="Loading shopping lists..."
        errorTitle="Your shopping lists could not be loaded"
        emptyTitle="No shopping lists yet"
        emptyDescription="Plan some meals, then choose Generate Shopping List on the meal plan."
        emptyAction={<ButtonLink href="/meal-plan">Go to Meal Plan</ButtonLink>}
      >
        <div className="space-y-5">
          {state.lists.map((list) => (
            <ShoppingListCard key={list.id} list={list} state={state} />
          ))}
        </div>
      </DataState>
    </section>
  );
}
