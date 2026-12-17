"use client";

import { FormEvent, useEffect, useState } from "react";
import { Account, accountRequest } from "@/features/account/api";
import { useParams, usePathname, useRouter } from "next/navigation";
import { ApiError, getErrorMessage } from "@/lib/api/client";
import type { RecipeDetails, RecipeDetailsIngredient as RecipeIngredient } from "@/lib/api/types";
import { setRedirectPath } from "@/lib/auth";
import { useFeedback } from "@/lib/use-feedback";
import { useFormErrors } from "@/lib/use-form-errors";
import { useSession } from "@/lib/use-session";
import { rules } from "@/lib/validation";
import { mealPlanApi } from "@/features/meal-plan/api";
import { recipeDetailsApi } from "@/features/recipes/api";
import { useFavoriteRecipes } from "@/features/recipes/useFavoriteRecipes";
import Alert from "@/components/ui/Alert";
import Button, { ButtonLink } from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import FormError from "@/components/ui/FormError";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { TextField } from "@/components/ui/Field";

function getTodayDateInputValue() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function RecipeDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const id = params.id;
  const { status } = useSession();
  const feedback = useFeedback();

  const [recipe, setRecipe] = useState<RecipeDetails | null>(null);
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);
  const [selectedServings, setSelectedServings] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ message: string; notFound: boolean } | null>(null);
  // Raised by "Try again" to load the recipe once more.
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [wasAddedToMealPlan, setWasAddedToMealPlan] = useState(false);
  const [isAddingToMealPlan, setIsAddingToMealPlan] = useState(false);
  const [isMealPlanDialogOpen, setIsMealPlanDialogOpen] = useState(false);
  const [plannedDate, setPlannedDate] = useState(getTodayDateInputValue);
  const [mealPlanServings, setMealPlanServings] = useState("1");
  const mealPlanErrors = useFormErrors(["plannedDate", "servings"] as const);
  const favorites = useFavoriteRecipes();
  const isFavorite = favorites.favoriteIds.has(Number(id));
  const isTogglingFavorite = favorites.pendingRecipeId === Number(id);

  useEffect(() => {
    async function fetchRecipeDetails() {
      try {
        const details = await recipeDetailsApi.get(id);
        // Signed-in users may have chosen a default number of servings.
        const account = status === "authenticated" ? await accountRequest<Account>().catch(() => null) : null;
        const servings = account?.preferences.defaultServings ?? Math.max(1, details.servings);
        setRecipe(details);
        setIngredients(details.ingredients);
        setSelectedServings(servings);
        setMealPlanServings(String(servings));
        setLoadError(null);
      } catch (error) {
        setLoadError({
          message: getErrorMessage(error, "Recipe details could not be loaded."),
          notFound: error instanceof ApiError && error.status === 404
        });
      } finally {
        setIsLoading(false);
      }
    }

    if (status === "loading") {
      return;
    }

    fetchRecipeDetails();
  }, [id, status, loadAttempt]);

  useEffect(() => {
    if (!recipe) {
      return;
    }

    async function fetchPreview() {
      try {
        const preview = await recipeDetailsApi.preview(id, selectedServings);
        setIngredients(preview.ingredients);
      } catch (error) {
        // The recipe stays on screen; only the scaled amounts are missing.
        feedback.fail(error, "Ingredient amounts could not be updated for this number of servings.");
      }
    }

    fetchPreview();
  }, [feedback, id, recipe, selectedServings]);

  if (isLoading) {
    return <LoadingState label="Loading recipe details..." />;
  }

  if (loadError || !recipe) {
    return loadError?.notFound ? (
      <ErrorState
        title="This recipe does not exist"
        message="It may have been removed. Browse the other recipes instead."
      />
    ) : (
      <ErrorState
        title="Recipe could not be shown"
        message={loadError?.message ?? "Recipe details could not be loaded."}
        onRetry={() => {
          setIsLoading(true);
          setLoadAttempt((attempt) => attempt + 1);
        }}
      />
    );
  }

  const hasValidImageUrl =
    recipe.imageUrl !== null
    && recipe.imageUrl.trim().length > 0
    && recipe.imageUrl !== "string"
    && URL.canParse(recipe.imageUrl);

  function openMealPlanDialog() {
    if (!recipe) {
      return;
    }

    if (status !== "authenticated") {
      setRedirectPath(pathname);
      router.push("/login");
      return;
    }

    mealPlanErrors.reset();
    setWasAddedToMealPlan(false);
    setPlannedDate((currentDate) => currentDate || getTodayDateInputValue());
    setMealPlanServings(String(Math.max(1, selectedServings || recipe.servings || 1)));
    setIsMealPlanDialogOpen(true);
  }

  function closeMealPlanDialog() {
    if (isAddingToMealPlan) {
      return;
    }

    setIsMealPlanDialogOpen(false);
    mealPlanErrors.reset();
  }

  async function handleAddToMealPlan(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();

    if (!recipe) {
      return;
    }

    const isValid = mealPlanErrors.check(
      { plannedDate, servings: mealPlanServings },
      {
        plannedDate: [rules.required("Choose the day you will cook it.")],
        servings: [
          rules.required("Servings is required."),
          (value) => (Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 50 ? null : "Use a whole number from 1 to 50.")
        ]
      }
    );

    if (!isValid) {
      return;
    }

    try {
      setIsAddingToMealPlan(true);
      await mealPlanApi.add({ recipeId: recipe.id, servings: Number(mealPlanServings), plannedDate });
      setWasAddedToMealPlan(true);
      setIsMealPlanDialogOpen(false);
    } catch (error) {
      mealPlanErrors.fail(error, "The recipe could not be added to your meal plan.");
    } finally {
      setIsAddingToMealPlan(false);
    }
  }

  function handleToggleFavorite() {
    if (!recipe) {
      return;
    }

    void favorites.toggleFavorite(recipe.id);
  }

  return (
    <section className="page-section">
      <div className="app-card overflow-hidden">
        {hasValidImageUrl ? (
          <div
            className="h-64 bg-cover bg-center"
            style={{ backgroundImage: `url(${recipe.imageUrl})` }}
            aria-label={recipe.title}
          />
        ) : (
          <div className="flex h-64 items-center justify-center bg-emerald-50 text-sm font-medium text-emerald-700">
            Image placeholder
          </div>
        )}

        <div className="space-y-6 p-6">
          <div>
            <p className="eyebrow">
              {recipe.categoryName ?? "Uncategorized"}
            </p>
            <h1 className="page-title">
              {recipe.title}
            </h1>
            <p className="page-description">
              {recipe.description ?? "No description provided."}
            </p>
          </div>

          <div className="grid gap-4 border-t border-slate-100 pt-6 text-sm text-slate-700 sm:grid-cols-3">
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Servings
              </span>
              <div className="mt-2 flex items-center gap-3" role="group" aria-label="Servings">
                <button
                  type="button"
                  onClick={() => setSelectedServings((currentServings) => Math.max(1, currentServings - 1))}
                  disabled={selectedServings <= 1}
                  aria-label="Fewer servings"
                  className="stepper-button"
                >
                  −
                </button>
                {/* Read out after each change, for example "3 servings". */}
                <span className="min-w-8 text-center font-medium text-slate-900" aria-live="polite" aria-atomic="true">
                  {selectedServings}
                  <span className="sr-only"> {selectedServings === 1 ? "serving" : "servings"}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedServings((currentServings) => Math.min(50, currentServings + 1))}
                  disabled={selectedServings >= 50}
                  aria-label="More servings"
                  className="stepper-button"
                >
                  +
                </button>
              </div>
            </div>
            <InfoItem
              label="Preparation"
              value={`${recipe.preparationTimeMinutes} min`}
            />
            <InfoItem label="Cooking" value={`${recipe.cookingTimeMinutes} min`} />
          </div>

          <div className="border-t border-slate-100 pt-6">
            <div className="flex flex-wrap gap-3">
              <Button onClick={openMealPlanDialog} disabled={isAddingToMealPlan}>
                Add to Meal Plan
              </Button>
              <Button
                variant={isFavorite ? "primary" : "secondary"}
                onClick={handleToggleFavorite}
                isLoading={isTogglingFavorite}
                loadingText="Saving..."
                aria-pressed={isFavorite}
              >
                {isFavorite ? "♥ Saved" : "♡ Save"}
              </Button>
            </div>

            {wasAddedToMealPlan && (
              <Alert tone="success" title="Added to your meal plan" className="mt-4" onDismiss={() => setWasAddedToMealPlan(false)}>
                <ButtonLink href="/meal-plan" variant="secondary" size="sm" className="mt-2">
                  Go to Meal Plan
                </ButtonLink>
              </Alert>
            )}
          </div>
        </div>
      </div>

      <Dialog
        open={isMealPlanDialogOpen}
        onClose={closeMealPlanDialog}
        title={`Add ${recipe.title}`}
        description="Choose the day you will cook it and how many people it is for."
        footer={
          <>
            <Button variant="secondary" onClick={closeMealPlanDialog} disabled={isAddingToMealPlan}>
              Cancel
            </Button>
            <Button type="submit" form="meal-plan-form" isLoading={isAddingToMealPlan} loadingText="Adding...">
              Add to Meal Plan
            </Button>
          </>
        }
      >
        <form id="meal-plan-form" className="space-y-4" onSubmit={handleAddToMealPlan} noValidate>
          <TextField
            label="Date"
            id="planned-date"
            type="date"
            value={plannedDate}
            error={mealPlanErrors.fieldErrors.plannedDate}
            onChange={(event) => {
              setPlannedDate(event.target.value);
              mealPlanErrors.clearField("plannedDate");
            }}
            required
          />

          <TextField
            label="Servings"
            id="meal-plan-servings"
            type="number"
            min="1"
            max="50"
            step="1"
            value={mealPlanServings}
            error={mealPlanErrors.fieldErrors.servings}
            onChange={(event) => {
              setMealPlanServings(event.target.value);
              mealPlanErrors.clearField("servings");
            }}
            required
          />

          <FormError message={mealPlanErrors.formError} />
        </form>
      </Dialog>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="app-card p-5 lg:col-span-1">
          <h2 className="text-xl font-semibold tracking-normal">Ingredients</h2>
          {ingredients.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              No ingredients added yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {ingredients.map((ingredient) => (
                <li
                  key={`${ingredient.ingredientId}-${ingredient.unitId}`}
                  className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 text-sm last:border-b-0 last:pb-0"
                >
                  <span className="font-medium text-slate-800">
                    {ingredient.ingredientName ?? "Ingredient"}
                  </span>
                  <span className="text-slate-600">
                    {ingredient.quantity}{" "}
                    {ingredient.unitShortName ?? ingredient.unitName ?? ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="app-card p-5 lg:col-span-2">
          <h2 className="text-xl font-semibold tracking-normal">Steps</h2>
          {recipe.steps.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">No steps added yet.</p>
          ) : (
            <ol className="mt-4 space-y-4">
              {[...recipe.steps]
                .sort((first, second) => first.stepNumber - second.stepNumber)
                .map((step) => (
                  <li key={step.id} className="flex gap-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-sm font-semibold text-white">
                      {step.stepNumber}
                    </span>
                    <p className="pt-1 text-sm leading-6 text-slate-700">
                      {step.instruction}
                    </p>
                  </li>
                ))}
            </ol>
          )}
        </section>
      </div>

      <section className="app-card p-5">
        <h2 className="text-xl font-semibold tracking-normal">Tools</h2>
        {recipe.tools.length === 0 ? (
          <p className="mt-4 text-sm text-slate-600">No tools added yet.</p>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            {recipe.tools.map((tool) => (
              <span
                key={tool.id}
                className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
              >
                {tool.name}
              </span>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </span>
      <span className="mt-1 block font-medium text-slate-900">{value}</span>
    </div>
  );
}
