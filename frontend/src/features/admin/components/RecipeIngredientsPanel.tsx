"use client";

import { FormEvent, useState } from "react";
import Button from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import FormError from "@/components/ui/FormError";
import { DataState } from "@/components/ui/States";
import type { Ingredient, Recipe, Unit } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import { useFeedback } from "@/lib/use-feedback";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";
import { recipeIngredientApi } from "@/features/recipes/api";
import { SelectField, TextField } from "@/components/ui/Field";

type RecipeIngredientsPanelProps = {
  recipe: Recipe | null;
  ingredients: Ingredient[];
  units: Unit[];
};

export default function RecipeIngredientsPanel({ recipe, ingredients, units }: RecipeIngredientsPanelProps) {
  return (
    <section className="app-card p-6">
      <h2 className="text-xl font-semibold tracking-normal">
        {recipe ? `Ingredients for ${recipe.title}` : "Recipe Ingredients"}
      </h2>

      {recipe ? (
        // A new key reloads everything when another recipe is chosen.
        <RecipeIngredientsEditor key={recipe.id} recipe={recipe} ingredients={ingredients} units={units} />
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
  units
}: RecipeIngredientsPanelProps & { recipe: Recipe }) {
  const [ingredientId, setIngredientId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const feedback = useFeedback();
  const confirm = useConfirm();
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const errors = useFormErrors(["ingredientId", "unitId", "quantity"] as const);
  const list = useAsyncList(
    () => recipeIngredientApi.list(recipe.id),
    "Recipe ingredients could not be loaded."
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const isValid = errors.check(
      { ingredientId, unitId, quantity },
      {
        ingredientId: [rules.required("Choose an ingredient.")],
        unitId: [rules.required("Choose a unit.")],
        quantity: [rules.required("Quantity is required."), rules.number(0.01, "Use a quantity above 0.")]
      }
    );

    if (!isValid) {
      return;
    }

    setIsSubmitting(true);

    try {
      await recipeIngredientApi.add(recipe.id, {
        ingredientId: Number(ingredientId),
        unitId: Number(unitId),
        quantity: Number(quantity)
      });
      feedback.succeed("Recipe ingredient added.");
      setIngredientId("");
      setUnitId("");
      setQuantity("");
      await list.reload();
    } catch (error) {
      errors.fail(error, "Recipe ingredient could not be added.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(recipeIngredientId: number, name: string) {
    const confirmed = await confirm({
      title: `Remove ${name} from “${recipe.title}”?`,
      message: "This cannot be undone.",
      confirmLabel: "Remove",
      tone: "danger"
    });

    if (!confirmed) {
      return;
    }

    setDeletingId(recipeIngredientId);

    try {
      await recipeIngredientApi.remove(recipe.id, recipeIngredientId);
      feedback.succeed("Recipe ingredient deleted.");
      await list.reload();
    } catch (error) {
      feedback.fail(error, "Recipe ingredient could not be deleted.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <form className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={handleSubmit} noValidate>
        <SelectField label="Ingredient" id="recipe-ingredient" value={ingredientId} error={errors.fieldErrors.ingredientId} onChange={(event) => { setIngredientId(event.target.value); errors.clearField("ingredientId"); }} required>
            <option value="">Select ingredient</option>
            {ingredients.map((ingredient) => (
              <option key={ingredient.id} value={ingredient.id}>{ingredient.name}</option>
            ))}
          </SelectField>

        <SelectField label="Unit" id="recipe-unit" value={unitId} error={errors.fieldErrors.unitId} onChange={(event) => { setUnitId(event.target.value); errors.clearField("unitId"); }} required>
            <option value="">Select unit</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>{unit.name} ({unit.shortName})</option>
            ))}
          </SelectField>

        <TextField label="Quantity" id="recipe-quantity" type="number" min="0.01" step="0.01" value={quantity} error={errors.fieldErrors.quantity} onChange={(event) => { setQuantity(event.target.value); errors.clearField("quantity"); }} required />

        <div className="flex items-start sm:pt-7">
          <Button type="submit" isLoading={isSubmitting} loadingText="Adding..." className="w-full">
            Add
          </Button>
        </div>
      </form>
      <FormError message={errors.formError} className="mt-4" />

      <div className="mt-5">
        <DataState
          variant="inline"
          isLoading={list.isLoading}
          error={list.error}
          onRetry={() => void list.reload()}
          isEmpty={list.items.length === 0}
          loadingLabel="Loading recipe ingredients..."
          errorTitle="Recipe ingredients could not be loaded"
          emptyTitle="No ingredients yet"
          emptyDescription="Choose an ingredient, a unit and a quantity above."
        >
        <div className="space-y-3">
          {list.items.map((recipeIngredient) => (
            <article key={recipeIngredient.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-semibold text-slate-950">{recipeIngredient.ingredientName ?? "Ingredient"}</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {recipeIngredient.quantity} {recipeIngredient.unitShortName ?? ""}
                  </p>
                </div>

                <Button
                  variant="danger"
                  size="sm"
                  className="w-fit"
                  onClick={() => handleDelete(recipeIngredient.id, `“${recipeIngredient.ingredientName ?? "this ingredient"}”`)}
                  isLoading={deletingId === recipeIngredient.id}
                  loadingText="Deleting..."
                  aria-label={`Delete ${recipeIngredient.ingredientName ?? "ingredient"}`}
                >
                  Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      </DataState>
      </div>
    </>
  );
}
