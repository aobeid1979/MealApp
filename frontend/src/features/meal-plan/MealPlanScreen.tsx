"use client";

import Link from "next/link";
import { useState } from "react";
import Notice from "@/components/ui/Notice";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import type { MealPlanItem } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import { useFeedback } from "@/lib/use-feedback";
import { mealPlanApi } from "./api";
import MealPlanRow from "./MealPlanRow";
import PageHeader from "@/components/ui/PageHeader";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";

export default function MealPlanScreen() {
  const feedback = useFeedback();
  const confirm = useConfirm();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [rangeLoad, setRangeLoad] = useState<{ from: string; to: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [wasShoppingListGenerated, setWasShoppingListGenerated] = useState(false);
  const mealPlans = useAsyncList(
    () => (rangeLoad ? mealPlanApi.inRange(rangeLoad.from, rangeLoad.to) : mealPlanApi.mine()),
    (error) => setLoadError(error instanceof Error ? error.message : "Meal plan could not be loaded.")
  );

  async function filterByRange() {
    feedback.clear();
    setLoadError(null);

    try {
      const items = await mealPlanApi.inRange(startDate, endDate);
      setRangeLoad({ from: startDate, to: endDate });
      mealPlans.setItems(items);
      feedback.succeed("Meal plan range loaded.");
    } catch (error) {
      feedback.fail(error, "Meal plan range could not be loaded.");
    }
  }

  async function clearRange() {
    feedback.clear();

    const confirmed = await confirm({
      title: "Clear the selected range?",
      message: "Every planned meal between the start and end date will be removed.",
      confirmLabel: "Clear range",
      tone: "danger"
    });

    if (!confirmed) {
      return;
    }

    try {
      await mealPlanApi.clearRange(startDate, endDate);
      await mealPlans.reload();
      feedback.succeed("Selected range cleared.");
    } catch (error) {
      feedback.fail(error, "Meal plan range could not be cleared.");
    }
  }

  async function save(mealPlan: MealPlanItem, servings: number, plannedDate: string) {
    feedback.clear();

    try {
      const updated = await mealPlanApi.update(mealPlan.id, { recipeId: mealPlan.recipeId, servings, plannedDate });
      mealPlans.setItems((current) => current.map((item) => (item.id === mealPlan.id ? updated : item)));
      feedback.succeed("Meal plan item updated.");
      return true;
    } catch (error) {
      feedback.fail(error, "Meal plan item could not be updated.");
      return false;
    }
  }

  async function remove(id: number) {
    feedback.clear();

    try {
      await mealPlanApi.remove(id);
      mealPlans.setItems((current) => current.filter((item) => item.id !== id));
      feedback.succeed("Meal plan item removed.");
    } catch (error) {
      feedback.fail(error, "Meal plan item could not be removed.");
    }
  }

  async function generateShoppingList() {
    feedback.clear();
    setWasShoppingListGenerated(false);
    setIsGenerating(true);

    try {
      await mealPlanApi.generateShoppingList();
      feedback.succeed("Shopping list generated successfully.");
      setWasShoppingListGenerated(true);
    } catch (error) {
      feedback.fail(error, "Shopping list could not be generated.");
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
      />

      <Notice message={feedback.message} tone="success" />
      <Notice message={feedback.errorMessage ?? loadError} tone="error" />

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={generateShoppingList} disabled={isGenerating} className="primary-button w-fit">
          {isGenerating ? "Generating..." : "Generate Shopping List"}
        </button>
        {wasShoppingListGenerated && (
          <Link href="/shopping-list" className="secondary-button">Go to Shopping List</Link>
        )}
      </div>

      <div className="app-card p-5">
        <h2 className="text-lg font-semibold tracking-normal">Date range</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr_auto_auto] md:items-end">
          <TextField label="Start date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          <TextField label="End date" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          <button type="button" onClick={filterByRange} className="secondary-button">Filter</button>
          <button type="button" onClick={clearRange} className="danger-button">Clear selected range</button>
        </div>
      </div>

      {mealPlans.isLoading ? (
        <LoadingState label="Loading meal plan..." />
      ) : loadError ? null : mealPlans.items.length === 0 ? (
        <EmptyState
          title="No planned recipes yet."
          description="Open a recipe and choose Add to Meal Plan to plan when you will cook it."
          action={<ButtonLink href="/recipes">Browse recipes</ButtonLink>}
        />
      ) : (
        <div className="space-y-3">
          {mealPlans.items.map((mealPlan) => (
            <MealPlanRow key={mealPlan.id} mealPlan={mealPlan} onSave={save} onRemove={remove} onStartEditing={feedback.clear} />
          ))}
        </div>
      )}
    </section>
  );
}
