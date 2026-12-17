"use client";

import { FormEvent, useState } from "react";
import Button from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import FormError from "@/components/ui/FormError";
import { DataState } from "@/components/ui/States";
import type { Recipe, RecipeTool } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import { useFeedback } from "@/lib/use-feedback";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";
import { recipeToolApi } from "@/features/recipes/api";
import { TextField } from "@/components/ui/Field";

type RecipeToolsPanelProps = {
  recipe: Recipe | null;
};

export default function RecipeToolsPanel({ recipe }: RecipeToolsPanelProps) {
  return (
    <section className="app-card p-6">
      <h2 className="text-xl font-semibold tracking-normal">{recipe ? `Tools for ${recipe.title}` : "Recipe Tools"}</h2>

      {recipe ? (
        <RecipeToolsEditor key={recipe.id} recipe={recipe} />
      ) : (
        <p className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          Choose Manage Tools on a recipe.
        </p>
      )}
    </section>
  );
}

function RecipeToolsEditor({ recipe }: { recipe: Recipe }) {
  const [editingToolId, setEditingToolId] = useState<number | null>(null);
  const [toolName, setToolName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const feedback = useFeedback();
  const confirm = useConfirm();
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const errors = useFormErrors(["name"] as const);
  const list = useAsyncList(
    () => recipeToolApi.list(recipe.id),
    "Recipe tools could not be loaded."
  );

  function resetForm() {
    setEditingToolId(null);
    setToolName("");
    errors.reset();
  }

  function startEditing(tool: RecipeTool) {
    errors.reset();
    setEditingToolId(tool.id);
    setToolName(tool.name);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!errors.check({ name: toolName }, { name: [rules.required("Tool name is required.")] })) {
      return;
    }

    setIsSubmitting(true);

    try {
      const isEditing = editingToolId !== null;
      await recipeToolApi.save(recipe.id, editingToolId, toolName);
      feedback.succeed(isEditing ? "Recipe tool updated." : "Recipe tool added.");
      resetForm();
      await list.reload();
    } catch (error) {
      errors.fail(error, "Recipe tool could not be saved.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(toolId: number, name: string) {
    const confirmed = await confirm({
      title: `Remove ${name} from “${recipe.title}”?`,
      message: "This cannot be undone.",
      confirmLabel: "Remove",
      tone: "danger"
    });

    if (!confirmed) {
      return;
    }

    setDeletingId(toolId);

    try {
      await recipeToolApi.remove(recipe.id, toolId);
      feedback.succeed("Recipe tool deleted.");

      if (editingToolId === toolId) {
        resetForm();
      }

      await list.reload();
    } catch (error) {
      feedback.fail(error, "Recipe tool could not be deleted.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <form className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto]" onSubmit={handleSubmit} noValidate>
        <TextField label="Tool name" id="tool-name" type="text" value={toolName} error={errors.fieldErrors.name} onChange={(event) => { setToolName(event.target.value); errors.clearField("name"); }} required />

        <div className="flex flex-wrap items-start gap-2 sm:pt-7">
          <Button type="submit" isLoading={isSubmitting} loadingText="Saving...">
            {editingToolId !== null ? "Update Tool" : "Add Tool"}
          </Button>
          {editingToolId !== null && (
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
          loadingLabel="Loading recipe tools..."
          errorTitle="Recipe tools could not be loaded"
          emptyTitle="No tools yet"
          emptyDescription="Add the tools this recipe needs, for example a pot or an oven tray."
        >
        <div className="space-y-3">
          {list.items.map((tool) => (
            <article key={tool.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="font-semibold text-slate-950">{tool.name}</h3>

                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => startEditing(tool)} aria-label={`Update tool ${tool.name}`}>Update</Button>
                  <Button variant="danger" size="sm" onClick={() => handleDelete(tool.id, `the tool “${tool.name}”`)} isLoading={deletingId === tool.id} loadingText="Deleting..." aria-label={`Delete tool ${tool.name}`}>Delete</Button>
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
