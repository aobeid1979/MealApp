import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";

export function NoShoppingListItems() {
  return (
    <div className="mt-4">
      <EmptyState
        variant="inline"
        title="This shopping list has no items"
        description="Add an item above, or plan meals and generate a new list."
        action={<ButtonLink href="/meal-plan" variant="secondary">View Meal Plan</ButtonLink>}
      />
    </div>
  );
}
