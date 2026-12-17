"use client";

import type { RecipeDetailsIngredient } from "@/lib/api/types";
import { formatQuantity } from "../format";

export function ingredientKey(ingredient: RecipeDetailsIngredient) {
  return `${ingredient.ingredientId}-${ingredient.unitId}`;
}

type IngredientChecklistProps = {
  ingredients: RecipeDetailsIngredient[];
  /** Keys (see ingredientKey) of the ingredients the cook has ticked off. */
  checked: Set<string>;
  onToggle: (key: string) => void;
  /** Bigger text and rows, for cooking mode. */
  large?: boolean;
};

/** The ingredients as a list to tick off while preparing. Amounts are already scaled to the chosen servings. */
export default function IngredientChecklist({ ingredients, checked, onToggle, large = false }: IngredientChecklistProps) {
  return (
    <ul className={large ? "space-y-1" : "space-y-0.5"}>
      {ingredients.map((ingredient) => {
        const key = ingredientKey(ingredient);
        const isChecked = checked.has(key);
        const amount = `${formatQuantity(ingredient.quantity)} ${ingredient.unitShortName ?? ingredient.unitName ?? ""}`.trim();

        return (
          <li key={key}>
            <label
              className={`check-row rounded-lg px-2 transition-colors hover:bg-neutral-50 ${large ? "min-h-14 text-lg" : "min-h-10 text-sm"}`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => onToggle(key)}
                className={`${large ? "h-6 w-6" : "h-5 w-5"} shrink-0 rounded border-neutral-300 accent-brand-700 print:hidden`}
              />
              {/* On paper there is a box to tick by hand instead. */}
              <span className="hidden h-4 w-4 shrink-0 rounded border border-neutral-500 print:inline-block" aria-hidden />
              <span className={`flex flex-1 items-baseline justify-between gap-4 ${isChecked ? "text-neutral-500 line-through print:text-black print:no-underline" : ""}`}>
                <span className={isChecked ? "" : "font-medium text-neutral-900"}>{ingredient.ingredientName ?? "Ingredient"}</span>
                <span className={`shrink-0 tabular-nums ${isChecked ? "" : "text-neutral-700"}`}>{amount}</span>
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
