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
import CookingMode from "@/features/recipes/details/CookingMode";
import IngredientChecklist from "@/features/recipes/details/IngredientChecklist";
import { formatMinutes, servingsFromQuery } from "@/features/recipes/format";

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
  // Ingredients ticked off while preparing; shared with cooking mode.
  const [checkedIngredients, setCheckedIngredients] = useState<Set<string>>(() => new Set());
  const [isCooking, setIsCooking] = useState(false);
  const isFavorite = favorites.favoriteIds.has(Number(id));
  const isTogglingFavorite = favorites.pendingRecipeId === Number(id);

  useEffect(() => {
    async function fetchRecipeDetails() {
      try {
        const details = await recipeDetailsApi.get(id);
        // Signed-in users may have chosen a default number of servings.
        const account = status === "authenticated" ? await accountRequest<Account>().catch(() => null) : null;
        // A shared link (?servings=6) wins over the user's default, which wins over the recipe's own number.
        const servings =
          servingsFromQuery(window.location.search) ?? account?.preferences.defaultServings ?? Math.max(1, details.servings);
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

  // Keep the chosen servings in the address, so a reload or a shared link shows the same amounts.
  useEffect(() => {
    if (!recipe) return;
    const url = new URL(window.location.href);
    if (selectedServings === recipe.servings) {
      url.searchParams.delete("servings");
    } else {
      url.searchParams.set("servings", String(selectedServings));
    }
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
  }, [recipe, selectedServings]);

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

  function toggleIngredient(key: string) {
    setCheckedIngredients((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  // The phone's own share menu when there is one; otherwise copy the link.
  async function shareRecipe() {
    if (!recipe) return;
    const url = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({ title: recipe.title, text: recipe.description ?? undefined, url });
      } catch {
        // Closing the share menu is not an error.
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      feedback.succeed("Link copied. Paste it anywhere to share this recipe.");
    } catch {
      feedback.fail(new Error("The link could not be copied. Copy it from the address bar instead."), "");
    }
  }

  function handleToggleFavorite() {
    if (!recipe) {
      return;
    }

    void favorites.toggleFavorite(recipe.id);
  }

  const steps = [...recipe.steps].sort((first, second) => first.stepNumber - second.stepNumber);
  const totalMinutes = recipe.preparationTimeMinutes + recipe.cookingTimeMinutes;
  const checkedCount = ingredients.filter((ingredient) => checkedIngredients.has(`${ingredient.ingredientId}-${ingredient.unitId}`)).length;

  return (
    <section className="page-section">
      <article className="app-card overflow-hidden">
        {hasValidImageUrl ? (
          <div
            className="h-64 bg-cover bg-center print:hidden"
            style={{ backgroundImage: `url(${recipe.imageUrl})` }}
            role="img"
            aria-label={recipe.title}
          />
        ) : (
          <div className="flex h-64 items-center justify-center bg-brand-50 text-sm font-medium text-brand-700 print:hidden">
            No image yet
          </div>
        )}

        <div className="space-y-6 p-6 print:space-y-4 print:p-0">
          <div>
            <p className="eyebrow">{recipe.categoryName ?? "Uncategorized"}</p>
            <h1 className="page-title">{recipe.title}</h1>
            <p className="page-description">{recipe.description ?? "No description provided."}</p>
          </div>

          <dl className="grid grid-cols-2 gap-4 border-t border-neutral-100 pt-6 text-sm text-neutral-700 sm:grid-cols-4 print:pt-4">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Servings</dt>
              <dd className="mt-2 print:hidden">
                <div className="flex items-center gap-3" role="group" aria-label="Servings">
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
                <span className="min-w-8 text-center font-medium text-neutral-900" aria-live="polite" aria-atomic="true">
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
              </dd>
              <dd className="mt-1 hidden font-medium text-neutral-900 print:block">{selectedServings}</dd>
            </div>
            <InfoItem label="Preparation" value={formatMinutes(recipe.preparationTimeMinutes)} />
            <InfoItem label="Cooking" value={formatMinutes(recipe.cookingTimeMinutes)} />
            <InfoItem label="Total time" value={formatMinutes(totalMinutes)} strong />
          </dl>

          <div className="border-t border-neutral-100 pt-6 print:hidden">
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setIsCooking(true)} disabled={steps.length === 0}>
                Start cooking
              </Button>
              <Button variant="secondary" onClick={openMealPlanDialog} disabled={isAddingToMealPlan}>
                Add to Meal Plan
              </Button>
              <Button
                variant="secondary"
                onClick={handleToggleFavorite}
                isLoading={isTogglingFavorite}
                loadingText="Saving..."
                aria-pressed={isFavorite}
              >
                {isFavorite ? "♥ Saved" : "♡ Save"}
              </Button>
              <Button variant="ghost" onClick={() => window.print()}>
                Print
              </Button>
              <Button variant="ghost" onClick={() => void shareRecipe()}>
                Share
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
      </article>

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

      <CookingMode
        open={isCooking}
        onClose={() => setIsCooking(false)}
        title={recipe.title}
        servings={selectedServings}
        steps={steps}
        ingredients={ingredients}
        checked={checkedIngredients}
        onToggleIngredient={toggleIngredient}
      />

      <div className="grid gap-6 lg:grid-cols-3 print:block print:space-y-6">
        <section className="app-card p-5 lg:col-span-1 print:p-0" aria-labelledby="ingredients-title">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="ingredients-title" className="text-xl font-semibold tracking-normal">
              Ingredients
            </h2>
            {ingredients.length > 0 && (
              <p className="text-sm text-neutral-500 print:hidden" aria-live="polite">
                {checkedCount} of {ingredients.length} ready
              </p>
            )}
          </div>
          <p className="mt-1 text-sm text-neutral-500">
            For {selectedServings} {selectedServings === 1 ? "serving" : "servings"}
            <span className="print:hidden">. Tick them off as you get them ready.</span>
          </p>
          {ingredients.length === 0 ? (
            <p className="mt-4 text-sm text-neutral-600">No ingredients added yet.</p>
          ) : (
            <div className="mt-3 -mx-2">
              <IngredientChecklist ingredients={ingredients} checked={checkedIngredients} onToggle={toggleIngredient} />
            </div>
          )}
          {checkedCount > 0 && (
            <Button variant="ghost" size="sm" className="mt-2 print:hidden" onClick={() => setCheckedIngredients(new Set())}>
              Untick all
            </Button>
          )}

          {recipe.tools.length > 0 && (
            <div className="mt-6 border-t border-neutral-100 pt-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-600">You will need</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {recipe.tools.map((tool) => (
                  <li key={tool.id} className="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-sm text-neutral-700">
                    {tool.name}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="app-card p-5 lg:col-span-2 print:p-0" aria-labelledby="steps-title">
          <h2 id="steps-title" className="text-xl font-semibold tracking-normal">
            Steps
          </h2>
          {steps.length === 0 ? (
            <p className="mt-4 text-sm text-neutral-600">No steps added yet.</p>
          ) : (
            <ol className="mt-5 space-y-6">
              {steps.map((step, index) => (
                <li key={step.id} className="flex gap-4 print:break-inside-avoid">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white print:border print:border-black print:bg-white print:text-black"
                    aria-hidden
                  >
                    {index + 1}
                  </span>
                  <div className="pt-1">
                    <h3 className="sr-only">Step {index + 1}</h3>
                    <p className="text-base leading-7 text-neutral-800">{step.instruction}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <p className="hidden text-xs text-neutral-500 print:block">Printed from MealApp · {typeof window === "undefined" ? "" : window.location.href}</p>
    </section>
  );
}

function InfoItem({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{label}</dt>
      <dd className={`mt-1 ${strong ? "text-lg font-semibold text-brand-800 print:text-black" : "font-medium text-neutral-900"}`}>{value}</dd>
    </div>
  );
}
