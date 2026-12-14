"use client";

import { useState } from "react";
import type { MealPlanItem } from "@/lib/api/types";
import { formatCalendarDate, toDateInputValue } from "@/lib/dates";
import Button from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";

type MealPlanRowProps = {
  mealPlan: MealPlanItem;
  onSave: (mealPlan: MealPlanItem, servings: number, plannedDate: string) => Promise<boolean>;
  onRemove: (id: number) => Promise<void>;
};

export default function MealPlanRow({ mealPlan, onSave, onRemove }: MealPlanRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [servings, setServings] = useState("");
  const [plannedDate, setPlannedDate] = useState("");
  const errors = useFormErrors(["servings", "plannedDate"] as const);

  function startEditing() {
    errors.reset();
    setServings(String(mealPlan.servings));
    setPlannedDate(toDateInputValue(mealPlan.plannedDate));
    setIsEditing(true);
  }

  async function save() {
    const isValid = errors.check(
      { servings, plannedDate },
      {
        servings: [
          rules.required("Servings is required."),
          (value) => (Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 50 ? null : "Use a whole number from 1 to 50.")
        ],
        plannedDate: [rules.required("Choose a date.")]
      }
    );

    if (!isValid) {
      return;
    }

    setIsSaving(true);

    try {
      if (await onSave(mealPlan, Number(servings), plannedDate)) {
        setIsEditing(false);
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function remove() {
    setIsRemoving(true);

    try {
      await onRemove(mealPlan.id);
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <article className="app-card interactive-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-lg font-semibold tracking-normal">{mealPlan.recipeTitle ?? "Recipe"}</h2>
        <p className="mt-2 text-sm text-slate-600">
          {mealPlan.servings} servings · Planned for {formatCalendarDate(mealPlan.plannedDate)}
        </p>
        {isEditing && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <TextField
              label="Servings"
              type="number"
              min="1"
              max="50"
              value={servings}
              error={errors.fieldErrors.servings}
              onChange={(event) => {
                setServings(event.target.value);
                errors.clearField("servings");
              }}
            />
            <TextField
              label="Planned date"
              type="date"
              value={plannedDate}
              error={errors.fieldErrors.plannedDate}
              onChange={(event) => {
                setPlannedDate(event.target.value);
                errors.clearField("plannedDate");
              }}
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {isEditing ? (
          <>
            <Button onClick={save} isLoading={isSaving} loadingText="Saving...">Save</Button>
            <Button variant="secondary" onClick={() => setIsEditing(false)} disabled={isSaving}>Cancel</Button>
          </>
        ) : (
          <Button variant="secondary" onClick={startEditing}>Edit</Button>
        )}
        <Button variant="danger" onClick={remove} isLoading={isRemoving} loadingText="Removing...">Remove</Button>
      </div>
    </article>
  );
}
