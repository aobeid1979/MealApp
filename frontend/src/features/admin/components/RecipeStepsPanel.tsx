"use client";

import { FormEvent, useState } from "react";
import ListState from "@/components/ui/ListState";
import type { Recipe, RecipeStep } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import type { useFeedback } from "@/lib/use-feedback";
import { recipeStepApi } from "@/features/recipes/api";

type RecipeStepsPanelProps = {
  recipe: Recipe | null;
  feedback: ReturnType<typeof useFeedback>;
};

export default function RecipeStepsPanel({ recipe, feedback }: RecipeStepsPanelProps) {
  return (
    <section className="app-card p-6">
      <h2 className="text-xl font-semibold tracking-normal">{recipe ? `Steps for ${recipe.title}` : "Recipe Steps"}</h2>

      {recipe ? (
        <RecipeStepsEditor key={recipe.id} recipe={recipe} feedback={feedback} />
      ) : (
        <p className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          Choose Manage Steps on a recipe.
        </p>
      )}
    </section>
  );
}

function RecipeStepsEditor({ recipe, feedback }: { recipe: Recipe; feedback: RecipeStepsPanelProps["feedback"] }) {
  const [editingStepId, setEditingStepId] = useState<number | null>(null);
  const [stepNumber, setStepNumber] = useState("");
  const [instruction, setInstruction] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const list = useAsyncList(
    () => recipeStepApi.list(recipe.id),
    (error) => feedback.fail(error, "Recipe steps could not be loaded.")
  );

  function resetForm() {
    setEditingStepId(null);
    setStepNumber("");
    setInstruction("");
  }

  function startEditing(step: RecipeStep) {
    feedback.clear();
    setEditingStepId(step.id);
    setStepNumber(String(step.stepNumber));
    setInstruction(step.instruction);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    feedback.clear();
    setIsSubmitting(true);

    try {
      const isEditing = editingStepId !== null;
      await recipeStepApi.save(recipe.id, editingStepId, { stepNumber: Number(stepNumber), instruction });
      feedback.succeed(isEditing ? "Recipe step updated successfully." : "Recipe step added successfully.");
      resetForm();
      await list.reload();
    } catch (error) {
      feedback.fail(error, "Recipe step could not be saved.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(stepId: number) {
    feedback.clear();

    try {
      await recipeStepApi.remove(recipe.id, stepId);
      feedback.succeed("Recipe step deleted successfully.");

      if (editingStepId === stepId) {
        resetForm();
      }

      await list.reload();
    } catch (error) {
      feedback.fail(error, "Recipe step could not be deleted.");
    }
  }

  return (
    <>
      <form className="mt-5 grid gap-4 lg:grid-cols-[160px_1fr_auto]" onSubmit={handleSubmit}>
        <div>
          <label className="form-label" htmlFor="step-number">Step number</label>
          <input id="step-number" type="number" min="1" value={stepNumber} onChange={(event) => setStepNumber(event.target.value)} required className="form-input" />
        </div>

        <div>
          <label className="form-label" htmlFor="step-instruction">Instruction</label>
          <textarea id="step-instruction" value={instruction} onChange={(event) => setInstruction(event.target.value)} rows={3} required className="form-input" />
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <button type="submit" disabled={isSubmitting} className="primary-button">
            {isSubmitting ? "Saving..." : editingStepId !== null ? "Update Step" : "Add Step"}
          </button>
          {editingStepId !== null && (
            <button type="button" onClick={resetForm} className="secondary-button">Cancel</button>
          )}
        </div>
      </form>

      <ListState isLoading={list.isLoading} isEmpty={list.items.length === 0} loadingText="Loading recipe steps..." emptyText="No steps added to this recipe.">
        <div className="mt-5 space-y-3">
          {list.items.map((step) => (
            <article key={step.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-semibold text-slate-950">Step {step.stepNumber}</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{step.instruction}</p>
                </div>

                <div className="flex gap-2">
                  <button type="button" onClick={() => startEditing(step)} className="secondary-button px-3 py-1 text-xs">Update</button>
                  <button type="button" onClick={() => handleDelete(step.id)} className="danger-button px-3 py-1 text-xs">Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </ListState>
    </>
  );
}
