"use client";

import { FormEvent, useState } from "react";
import Button from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import FormError from "@/components/ui/FormError";
import { DataState } from "@/components/ui/States";
import type { Recipe, RecipeStep } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import { useFeedback } from "@/lib/use-feedback";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";
import { recipeStepApi } from "@/features/recipes/api";
import { TextField, TextareaField } from "@/components/ui/Field";

type RecipeStepsPanelProps = {
  recipe: Recipe | null;
};

export default function RecipeStepsPanel({ recipe }: RecipeStepsPanelProps) {
  return (
    <section className="app-card p-6">
      <h2 className="text-xl font-semibold tracking-normal">{recipe ? `Steps for ${recipe.title}` : "Recipe Steps"}</h2>

      {recipe ? (
        <RecipeStepsEditor key={recipe.id} recipe={recipe} />
      ) : (
        <p className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          Choose Manage Steps on a recipe.
        </p>
      )}
    </section>
  );
}

function RecipeStepsEditor({ recipe }: { recipe: Recipe }) {
  const [editingStepId, setEditingStepId] = useState<number | null>(null);
  const [stepNumber, setStepNumber] = useState("");
  const [instruction, setInstruction] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const feedback = useFeedback();
  const confirm = useConfirm();
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const errors = useFormErrors(["stepNumber", "instruction"] as const);
  const list = useAsyncList(
    () => recipeStepApi.list(recipe.id),
    "Recipe steps could not be loaded."
  );

  function resetForm() {
    setEditingStepId(null);
    setStepNumber("");
    setInstruction("");
    errors.reset();
  }

  function startEditing(step: RecipeStep) {
    errors.reset();
    setEditingStepId(step.id);
    setStepNumber(String(step.stepNumber));
    setInstruction(step.instruction);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const isValid = errors.check(
      { stepNumber, instruction },
      {
        stepNumber: [rules.required("Step number is required."), rules.number(1, "Use a step number of 1 or more.")],
        instruction: [rules.required("Instruction is required.")]
      }
    );

    if (!isValid) {
      return;
    }

    setIsSubmitting(true);

    try {
      const isEditing = editingStepId !== null;
      await recipeStepApi.save(recipe.id, editingStepId, { stepNumber: Number(stepNumber), instruction });
      feedback.succeed(isEditing ? "Recipe step updated." : "Recipe step added.");
      resetForm();
      await list.reload();
    } catch (error) {
      errors.fail(error, "Recipe step could not be saved.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(stepId: number, name: string) {
    const confirmed = await confirm({
      title: `Remove ${name} from “${recipe.title}”?`,
      message: "This cannot be undone.",
      confirmLabel: "Remove",
      tone: "danger"
    });

    if (!confirmed) {
      return;
    }

    setDeletingId(stepId);

    try {
      await recipeStepApi.remove(recipe.id, stepId);
      feedback.succeed("Recipe step deleted.");

      if (editingStepId === stepId) {
        resetForm();
      }

      await list.reload();
    } catch (error) {
      feedback.fail(error, "Recipe step could not be deleted.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <form className="mt-5 grid gap-4 lg:grid-cols-[160px_1fr_auto]" onSubmit={handleSubmit} noValidate>
        <TextField label="Step number" id="step-number" type="number" min="1" value={stepNumber} error={errors.fieldErrors.stepNumber} onChange={(event) => { setStepNumber(event.target.value); errors.clearField("stepNumber"); }} required />

        <TextareaField label="Instruction" id="step-instruction" value={instruction} error={errors.fieldErrors.instruction} onChange={(event) => { setInstruction(event.target.value); errors.clearField("instruction"); }} rows={3} required />

        <div className="flex flex-wrap items-start gap-2 lg:pt-7">
          <Button type="submit" isLoading={isSubmitting} loadingText="Saving...">
            {editingStepId !== null ? "Update Step" : "Add Step"}
          </Button>
          {editingStepId !== null && (
            <Button variant="secondary" onClick={resetForm}>Cancel</Button>
          )}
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
          loadingLabel="Loading recipe steps..."
          errorTitle="Recipe steps could not be loaded"
          emptyTitle="No steps yet"
          emptyDescription="Add the first step of the recipe above."
        >
        <div className="space-y-3">
          {list.items.map((step) => (
            <article key={step.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-semibold text-slate-950">Step {step.stepNumber}</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{step.instruction}</p>
                </div>

                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => startEditing(step)} aria-label={`Update step ${step.stepNumber}`}>Update</Button>
                  <Button variant="danger" size="sm" onClick={() => handleDelete(step.id, `step ${step.stepNumber}`)} isLoading={deletingId === step.id} loadingText="Deleting..." aria-label={`Delete step ${step.stepNumber}`}>Delete</Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </DataState>
      </div>
    </>
  );
}
