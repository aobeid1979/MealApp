import Link from "next/link";

export function ShoppingListsLoading() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center" role="status">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-600" />
        <p className="mt-4 text-center text-sm font-medium text-slate-700">Loading shopping lists...</p>
        <div className="mt-6 space-y-3">
          <div className="h-4 animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

export function NoShoppingLists() {
  return (
    <div className="flex min-h-[35vh] items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
      <div className="max-w-md">
        <h2 className="text-xl font-semibold text-slate-900">No shopping lists yet.</h2>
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

export function NoShoppingListItems() {
  return (
    <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
      <h3 className="text-base font-semibold text-slate-900">This shopping list has no items.</h3>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Items appear after adding meals to your meal plan, generating a list, or adding a custom item above.
      </p>
      <Link href="/meal-plan" className="secondary-button mt-5 inline-flex">
        View Meal Plan
      </Link>
    </div>
  );
}
