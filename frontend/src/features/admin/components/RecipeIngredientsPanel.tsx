"use client";

import { FormEvent, useState } from "react";
import ListState from "@/components/ui/ListState";
import type { Ingredient, Recipe, Unit } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import type { useFeedback } from "@/lib/use-feedback";
import { recipeIngredientApi } from "@/features/recipes/api";

type RecipeIngredientsPanelProps = {
  recipe: Recipe | null;
  ingredients: Ingredient[];
  units: Unit[];
  feedback: ReturnType<typeof useFeedback>;
};

export default function RecipeIngredientsPanel({ recipe, ingredients, units, feedback }: RecipeIngredientsPanelProps) {
  return (
    <section className="app-card p-6">
      <h2 className="text-xl font-semibold tracking-normal">
        {recipe ? `Ingredients for ${recipe.title}` : "Recipe Ingredients"}
      </h2>

      {recipe ? (
        // A new key reloads everything when another recipe is chosen.
        <RecipeIngredientsEditor key={recipe.id} recipe={recipe} ingredients={ingredients} units={units} feedback={feedback} />
      ) : (
        <p className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          Choose Manage Ingredients on a recipe.
        </p>
      )}
    </section>
  );
}

function RecipeIngredientsEditor({
  recipe,
  ingredients,
  units,
  feedback
}: RecipeIngredientsPanelProps & { recipe: Recipe }) {
  const [ingredientId, setIngredientId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const list = useAsyncList(
    () => recipeIngredientApi.list(recipe.id),
    (error) => feedback.fail(error, "Recipe ingredients could not be loaded.")
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    feedback.clear();
    setIsSubmitting(true);

    try {
      await recipeIngredientApi.add(recipe.id, {
        ingredientId: Number(ingredientId),
        unitId: Number(unitId),
        quantity: Number(quantity)
      });
      feedback.succeed("Recipe ingredient added successfully.");
      setIngredientId("");
      setUnitId("");
      setQuantity("");
      await list.reload();
    } catch (error) {
      feedback.fail(error, "Recipe ingredient could not be added.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(recipeIngredientId: number) {
    feedback.clear();

    try {
      await recipeIngredientApi.remove(recipe.id, recipeIngredientId);
      feedback.succeed("Recipe ingredient deleted successfully.");
      await list.reload();
    } catch (error) {
      feedback.fail(error, "Recipe ingredient could not be deleted.");
    }
  }

  return (
    <>
      <form className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={handleSubmit}>
        <div>
          <label className="form-label" htmlFor="recipe-ingredient">Ingredient</label>
          <select id="recipe-ingredient" value={ingredientId} onChange={(event) => setIngredientId(event.target.value)} required className="form-input">
            <option value="">Select ingredient</option>
            {ingredients.map((ingredient) => (
              <option key={ingredient.id} value={ingredient.id}>{ingredient.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label" htmlFor="recipe-unit">Unit</label>
          <select id="recipe-unit" value={unitId} onChange={(event) => setUnitId(event.target.value)} required className="form-input">
            <option value="">Select unit</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>{unit.name} ({unit.shortName})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label" htmlFor="recipe-quantity">Quantity</label>
          <input id="recipe-quantity" type="number" min="0.01" step="0.01" value={quantity} onChange={(event) => setQuantity(event.target.value)} required className="form-input" />
        </div>

        <div className="flex items-end">
          <button type="submit" disabled={isSubmitting} className="primary-button w-full">
            {isSubmitting ? "Adding..." : "Add"}
          </button>
        </div>
      </form>

      <ListState
        isLoading={list.isLoading}
        isEmpty={list.items.length === 0}
        loadingText="Loading recipe ingredients..."
        emptyText="No ingredients added to this recipe."
      >
        <div className="mt-5 space-y-3">
          {list.items.map((recipeIngredient) => (
            <article key={recipeIngredient.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-semibold text-slate-950">{recipeIngredient.ingredientName ?? "Ingredient"}</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {recipeIngredient.quantity} {recipeIngredient.unitShortName ?? ""}
                  </p>
                </div>

                <button type="button" onClick={() => handleDelete(recipeIngredient.id)} className="danger-button w-fit px-3 py-1 text-xs">
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      </ListState>
    </>
  );
}
