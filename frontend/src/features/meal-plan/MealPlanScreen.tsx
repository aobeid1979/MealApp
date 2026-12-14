"use client";

import { FormEvent, useState } from "react";
import Alert from "@/components/ui/Alert";
import Button, { ButtonLink } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import { TextField } from "@/components/ui/Field";
import PageHeader from "@/components/ui/PageHeader";
import { DataState } from "@/components/ui/States";
import type { MealPlanItem } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import { useFeedback } from "@/lib/use-feedback";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";
import { mealPlanApi } from "./api";
import MealPlanRow from "./MealPlanRow";

type RangeField = "startDate" | "endDate";

export default function MealPlanScreen() {
  const feedback = useFeedback();
  const confirm = useConfirm();
  const rangeErrors = useFormErrors<RangeField>(["startDate", "endDate"]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [rangeLoad, setRangeLoad] = useState<{ from: string; to: string } | null>(null);
  const [isFiltering, setIsFiltering] = useState(false);
  const [isClearingRange, setIsClearingRange] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [wasShoppingListGenerated, setWasShoppingListGenerated] = useState(false);
  const mealPlans = useAsyncList(
    () => (rangeLoad ? mealPlanApi.inRange(rangeLoad.from, rangeLoad.to) : mealPlanApi.mine()),
    "Your meal plan could not be loaded."
  );

  // Both dates are needed, and the end may not come before the start.
  function checkRange() {
    return rangeErrors.check(
      { startDate, endDate },
      {
        startDate: [rules.required("Choose a start date.")],
        endDate: [
          rules.required("Choose an end date."),
          (value) => (startDate && value && value < startDate ? "The end date cannot be before the start date." : null)
        ]
      }
    );
  }

  async function filterByRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!checkRange()) {
      return;
    }

    setIsFiltering(true);

    try {
      const items = await mealPlanApi.inRange(startDate, endDate);
      setRangeLoad({ from: startDate, to: endDate });
      mealPlans.setItems(items);
    } catch (error) {
      rangeErrors.fail(error, "The meal plan for these dates could not be loaded.");
    } finally {
      setIsFiltering(false);
    }
  }

  async function showAll() {
    rangeErrors.reset();
    setIsFiltering(true);

    try {
      mealPlans.setItems(await mealPlanApi.mine());
      setRangeLoad(null);
      setStartDate("");
      setEndDate("");
    } catch (error) {
      feedback.fail(error, "Your meal plan could not be loaded.");
    } finally {
      setIsFiltering(false);
    }
  }

  async function clearRange() {
    if (!checkRange()) {
      return;
    }

    const confirmed = await confirm({
      title: "Clear the selected range?",
      message: "Every planned meal between the start and end date will be removed.",
      confirmLabel: "Clear range",
      tone: "danger"
    });

    if (!confirmed) {
      return;
    }

    setIsClearingRange(true);

    try {
      await mealPlanApi.clearRange(startDate, endDate);
      await mealPlans.reload();
      feedback.succeed("Meals in the selected range removed.");
    } catch (error) {
      rangeErrors.fail(error, "The meals in this range could not be removed.");
    } finally {
      setIsClearingRange(false);
    }
  }

  async function save(mealPlan: MealPlanItem, servings: number, plannedDate: string) {
    try {
      const updated = await mealPlanApi.update(mealPlan.id, { recipeId: mealPlan.recipeId, servings, plannedDate });
      mealPlans.setItems((current) => current.map((item) => (item.id === mealPlan.id ? updated : item)));
      feedback.succeed("Meal updated.");
      return true;
    } catch (error) {
      feedback.fail(error, "The meal could not be updated.");
      return false;
    }
  }

  async function remove(id: number) {
    try {
      await mealPlanApi.remove(id);
      mealPlans.setItems((current) => current.filter((item) => item.id !== id));
      feedback.succeed("Meal removed from your plan.");
    } catch (error) {
      feedback.fail(error, "The meal could not be removed.");
    }
  }

  async function generateShoppingList() {
    setWasShoppingListGenerated(false);
    setIsGenerating(true);

    try {
      await mealPlanApi.generateShoppingList();
      setWasShoppingListGenerated(true);
    } catch (error) {
      feedback.fail(error, "The shopping list could not be generated.");
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <section className="page-section">
      <PageHeader
        eyebrow="Meal Plan"
        title="My Meal Plan"
        description="The recipes you plan to cook. Generate one shopping list for all of them."
        actions={
          <Button onClick={generateShoppingList} isLoading={isGenerating} loadingText="Generating...">
            Generate Shopping List
          </Button>
        }
      />

      {wasShoppingListGenerated && (
        <Alert tone="success" title="Your shopping list is ready" onDismiss={() => setWasShoppingListGenerated(false)}>
          <p>It has every ingredient from your planned meals, merged into one list.</p>
          <ButtonLink href="/shopping-list" variant="secondary" size="sm" className="mt-3">
            Go to Shopping List
          </ButtonLink>
        </Alert>
      )}

      <form className="app-card p-5" onSubmit={filterByRange} noValidate>
        <h2 className="text-lg font-semibold tracking-normal">Date range</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr_auto_auto] md:items-start">
          <TextField
            label="Start date"
            type="date"
            value={startDate}
            error={rangeErrors.fieldErrors.startDate}
            onChange={(event) => {
              setStartDate(event.target.value);
              rangeErrors.clearField("startDate");
            }}
          />
          <TextField
            label="End date"
            type="date"
            value={endDate}
            error={rangeErrors.fieldErrors.endDate}
            onChange={(event) => {
              setEndDate(event.target.value);
              rangeErrors.clearField("endDate");
            }}
          />
          <Button type="submit" variant="secondary" isLoading={isFiltering} loadingText="Filtering..." className="md:mt-7">
            Filter
          </Button>
          <Button variant="danger" onClick={clearRange} isLoading={isClearingRange} loadingText="Clearing..." className="md:mt-7">
            Clear selected range
          </Button>
        </div>
        {rangeErrors.formError && (
          <Alert tone="danger" className="mt-4">
            {rangeErrors.formError}
          </Alert>
        )}
        {rangeLoad && (
          <p className="mt-4 text-sm text-neutral-600">
            Showing meals from {rangeLoad.from} to {rangeLoad.to}.{" "}
            <button type="button" onClick={showAll} className="font-medium text-brand-700 underline underline-offset-2">
              Show all meals
            </button>
          </p>
        )}
      </form>

      <DataState
        isLoading={mealPlans.isLoading}
        error={mealPlans.error}
        onRetry={() => void mealPlans.reload()}
        isEmpty={mealPlans.items.length === 0}
        loadingLabel="Loading your meal plan..."
        errorTitle="Your meal plan could not be loaded"
        emptyTitle={rangeLoad ? "No meals planned for these dates" : "No planned recipes yet"}
        emptyDescription={
          rangeLoad
            ? "Choose other dates, or show all meals."
            : "Open a recipe and choose Add to Meal Plan to plan when you will cook it."
        }
        emptyAction={!rangeLoad && <ButtonLink href="/recipes">Browse recipes</ButtonLink>}
      >
        <div className="space-y-3">
          {mealPlans.items.map((mealPlan) => (
            <MealPlanRow key={mealPlan.id} mealPlan={mealPlan} onSave={save} onRemove={remove} />
          ))}
        </div>
      </DataState>
    </section>
  );
}
