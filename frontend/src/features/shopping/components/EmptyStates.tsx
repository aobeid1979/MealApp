import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, LoadingState } from "@/components/ui/States";

export function ShoppingListsLoading() {
  return <LoadingState label="Loading shopping lists..." />;
}

export function NoShoppingLists() {
  return (
    <EmptyState
      title="No shopping lists yet."
      description="Items appear here after you add meals to your meal plan and generate a shopping list."
      action={<ButtonLink href="/meal-plan">Go to Meal Plan</ButtonLink>}
    />
  );
}

export function NoShoppingListItems() {
  return (
    <div className="mt-4">
      <EmptyState
        variant="inline"
        title="This shopping list has no items."
        description="Items appear after adding meals to your meal plan, generating a list, or adding a custom item above."
        action={<ButtonLink href="/meal-plan" variant="secondary">View Meal Plan</ButtonLink>}
      />
    </div>
  );
}
