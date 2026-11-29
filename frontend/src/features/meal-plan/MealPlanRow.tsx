"use client";

import { useState } from "react";
import type { MealPlanItem } from "@/lib/api/types";
import { formatCalendarDate, toDateInputValue } from "@/lib/dates";

type MealPlanRowProps = {
  mealPlan: MealPlanItem;
  onSave: (mealPlan: MealPlanItem, servings: number, plannedDate: string) => Promise<boolean>;
  onRemove: (id: number) => void;
  onStartEditing: () => void;
};

export default function MealPlanRow({ mealPlan, onSave, onRemove, onStartEditing }: MealPlanRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [servings, setServings] = useState("");
  const [plannedDate, setPlannedDate] = useState("");

  function startEditing() {
    onStartEditing();
    setServings(String(mealPlan.servings));
    setPlannedDate(toDateInputValue(mealPlan.plannedDate));
    setIsEditing(true);
  }

  async function save() {
    if (await onSave(mealPlan, Number(servings), plannedDate)) {
      setIsEditing(false);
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
            <label className="form-label">
              Servings
              <input
                type="number"
                min="1"
                max="50"
                value={servings}
                onChange={(event) => setServings(event.target.value)}
                className="form-input"
              />
            </label>
            <label className="form-label">
              Planned date
              <input type="date" value={plannedDate} onChange={(event) => setPlannedDate(event.target.value)} className="form-input" />
            </label>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {isEditing ? (
          <>
            <button type="button" onClick={save} className="primary-button">Save</button>
            <button type="button" onClick={() => setIsEditing(false)} className="secondary-button">Cancel</button>
          </>
        ) : (
          <button type="button" onClick={startEditing} className="secondary-button">Edit</button>
        )}
        <button type="button" onClick={() => onRemove(mealPlan.id)} className="danger-button">Remove</button>
      </div>
    </article>
  );
}
