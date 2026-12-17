"use client";

import { ReactNode, useState } from "react";
import AccountSettings from "@/components/AccountSettings";
import { Account, accountRequest, syncAccountSession } from "@/features/account/api";
import ProtectedPage from "@/components/ProtectedPage";
import type { FavoriteRecipe, MealPlanItem, ShoppingList } from "@/lib/api/types";
import { formatCalendarDate } from "@/lib/dates";
import { useAsyncData } from "@/lib/use-async-data";
import { useAsyncList } from "@/lib/use-async-list";
import { useFeedback } from "@/lib/use-feedback";
import { mealPlanApi } from "@/features/meal-plan/api";
import { favoriteApi } from "@/features/recipes/api";
import { shoppingApi } from "@/features/shopping/api";
import PageHeader from "@/components/ui/PageHeader";
import Button, { ButtonLink } from "@/components/ui/Button";
import { DataState, ErrorState, Skeleton } from "@/components/ui/States";

export default function ProfilePage() {
  return (
    // Deleting the account signs the user out; the page then shows a confirmation instead of redirecting.
    <ProtectedPage roles={["User", "Admin"]} keepContentAfterSignOut>
      <ProfileScreen />
    </ProtectedPage>
  );
}

function ProfileScreen() {
  const feedback = useFeedback();
  const [accountDeleted, setAccountDeleted] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const account = useAsyncData<Account | null>(
    async () => {
      const loaded = await accountRequest<Account>();
      syncAccountSession(loaded);
      return loaded;
    },
    null,
    "Your account could not be loaded."
  );
  const favorites = useAsyncList<FavoriteRecipe>(favoriteApi.mine, "Your favorite recipes could not be loaded.");
  const mealPlans = useAsyncList<MealPlanItem>(mealPlanApi.mine, "Your meal plan could not be loaded.");
  const shoppingLists = useAsyncList<ShoppingList>(shoppingApi.myLists, "Your shopping lists could not be loaded.");
  const profile = account.data;

  async function handleRemoveFavorite(recipeId: number) {
    setRemovingId(recipeId);

    try {
      await favoriteApi.remove(recipeId);
      favorites.setItems((current) => current.filter((favorite) => favorite.recipeId !== recipeId));
      feedback.succeed("Removed from your favorites.");
    } catch (error) {
      feedback.fail(error, "The recipe could not be removed from your favorites.");
    } finally {
      setRemovingId(null);
    }
  }

  if (accountDeleted) {
    return (
      <section className="app-card p-6">
        <h1 className="page-title">Account deleted</h1>
        <p className="mt-3" role="status">Your account and saved account data have been deleted.</p>
        <ButtonLink href="/" className="mt-4">Back to home</ButtonLink>
      </section>
    );
  }

  return (
    <section className="page-section">
      <PageHeader
        eyebrow="Profile"
        title="My Profile"
        description="Manage your account, preferences and saved meals."
        actions={<ButtonLink href="/change-password" variant="secondary">Change password</ButtonLink>}
      />

      {account.error ? (
        <ErrorState variant="inline" title="Your account could not be loaded" message={account.error} onRetry={() => void account.reload()} />
      ) : (
        <>
          <div className="app-card p-6 sm:p-8">
            <div className="grid gap-4 sm:grid-cols-3">
              <ProfileField label="Name" value={profile ? profile.name || "—" : undefined} />
              <ProfileField label="Email" value={profile ? profile.email || "—" : undefined} />
              <ProfileField label="Role" value={profile ? profile.role || "—" : undefined} />
            </div>
          </div>

          {profile && <AccountSettings account={profile} onChange={account.setData} onDeleted={() => setAccountDeleted(true)} />}
        </>
      )}

      <section className="app-card p-5">
        <h2 className="text-lg font-semibold tracking-normal text-neutral-950">My Favorite Recipes</h2>

        <div className="mt-4">
          <DataState
            variant="inline"
            isLoading={favorites.isLoading}
            error={favorites.error}
            onRetry={() => void favorites.reload()}
            isEmpty={favorites.items.length === 0}
            loadingLabel="Loading favorites..."
            errorTitle="Your favorite recipes could not be loaded"
            emptyTitle="No favorite recipes yet"
            emptyDescription="Browse recipes and save the meals you want to come back to."
            emptyAction={<ButtonLink href="/recipes">Browse Recipes</ButtonLink>}
          >
            <div className="grid gap-4 md:grid-cols-2">
              {favorites.items.map((favorite) => (
                <article key={favorite.id} className="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{favorite.categoryName ?? "Recipe"}</p>
                  <h3 className="mt-1 text-base font-semibold tracking-normal text-neutral-950">{favorite.recipeTitle ?? "Recipe"}</h3>
                  <p className="mt-2 text-sm leading-6 text-neutral-600">{favorite.recipeDescription ?? "No description provided."}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <ButtonLink href={`/recipes/${favorite.recipeId}`}>View</ButtonLink>
                    <Button
                      variant="danger"
                      onClick={() => handleRemoveFavorite(favorite.recipeId)}
                      isLoading={removingId === favorite.recipeId}
                      loadingText="Removing..."
                    >
                      Remove
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </DataState>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <SummaryCard
          title="My Meal Plans"
          href="/meal-plan"
          linkLabel="View my meal plan"
          list={mealPlans}
          loadingLabel="Loading meal plan summary..."
          errorTitle="Your meal plan could not be loaded"
          count={(count) => `${count} planned recipe${count === 1 ? "" : "s"}.`}
          renderItem={(mealPlan) => (
            <>
              <span className="font-medium text-neutral-900">{mealPlan.recipeTitle ?? "Recipe"}</span>
              <span className="mt-1 block text-neutral-600">
                {mealPlan.servings} servings · {formatCalendarDate(mealPlan.plannedDate)}
              </span>
            </>
          )}
        />

        <SummaryCard
          title="My Shopping Lists"
          href="/shopping-list"
          linkLabel="View my shopping lists"
          list={shoppingLists}
          loadingLabel="Loading shopping list summary..."
          errorTitle="Your shopping lists could not be loaded"
          count={(count) => `${count} shopping list${count === 1 ? "" : "s"}.`}
          renderItem={(shoppingList) => (
            <>
              <span className="font-medium text-neutral-900">{shoppingList.name}</span>
              <span className="mt-1 block text-neutral-600">
                {shoppingList.items.filter((item) => item.isChecked).length}/{shoppingList.items.length} items checked
              </span>
            </>
          )}
        />
      </div>
    </section>
  );
}

type SummaryCardProps<T extends { id: number }> = {
  title: string;
  href: string;
  linkLabel: string;
  list: { items: T[]; isLoading: boolean; error: string | null; reload: () => Promise<void> };
  loadingLabel: string;
  errorTitle: string;
  count: (count: number) => string;
  renderItem: (item: T) => ReactNode;
};

// A small card with a count and the first three items, linking to the full page.
function SummaryCard<T extends { id: number }>({ title, href, linkLabel, list, loadingLabel, errorTitle, count, renderItem }: SummaryCardProps<T>) {
  return (
    <section className="app-card p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-normal text-neutral-950">{title}</h2>
          {!list.isLoading && !list.error && <p className="mt-2 text-sm leading-6 text-neutral-600">{count(list.items.length)}</p>}
        </div>
        <ButtonLink href={href} variant="secondary" className="w-fit">{linkLabel}</ButtonLink>
      </div>

      {(list.isLoading || list.error || list.items.length > 0) && (
        <div className="mt-4">
          <DataState
            variant="inline"
            isLoading={list.isLoading}
            error={list.error}
            onRetry={() => void list.reload()}
            isEmpty={false}
            loadingLabel={loadingLabel}
            errorTitle={errorTitle}
            emptyTitle=""
          >
            <ul className="space-y-3">
              {list.items.slice(0, 3).map((item) => (
                <li key={item.id} className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm">
                  {renderItem(item)}
                </li>
              ))}
            </ul>
          </DataState>
        </div>
      )}
    </section>
  );
}

function ProfileField({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{label}</p>
      {value ? <p className="mt-2 text-sm font-medium text-neutral-900">{value}</p> : <Skeleton className="mt-3 h-4 w-2/3" />}
    </div>
  );
}
