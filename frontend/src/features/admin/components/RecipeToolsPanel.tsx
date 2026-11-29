"use client";

import { FormEvent, useState } from "react";
import ListState from "@/components/ui/ListState";
import type { Recipe, RecipeTool } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import type { useFeedback } from "@/lib/use-feedback";
import { recipeToolApi } from "@/features/recipes/api";

type RecipeToolsPanelProps = {
  recipe: Recipe | null;
  feedback: ReturnType<typeof useFeedback>;
};

export default function RecipeToolsPanel({ recipe, feedback }: RecipeToolsPanelProps) {
  return (
    <section className="app-card p-6">
      <h2 className="text-xl font-semibold tracking-normal">{recipe ? `Tools for ${recipe.title}` : "Recipe Tools"}</h2>

      {recipe ? (
        <RecipeToolsEditor key={recipe.id} recipe={recipe} feedback={feedback} />
      ) : (
        <p className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          Choose Manage Tools on a recipe.
        </p>
      )}
    </section>
  );
}

function RecipeToolsEditor({ recipe, feedback }: { recipe: Recipe; feedback: RecipeToolsPanelProps["feedback"] }) {
  const [editingToolId, setEditingToolId] = useState<number | null>(null);
  const [toolName, setToolName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const list = useAsyncList(
    () => recipeToolApi.list(recipe.id),
    (error) => feedback.fail(error, "Recipe tools could not be loaded.")
  );

  function resetForm() {
    setEditingToolId(null);
    setToolName("");
  }

  function startEditing(tool: RecipeTool) {
    feedback.clear();
    setEditingToolId(tool.id);
    setToolName(tool.name);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    feedback.clear();
    setIsSubmitting(true);

    try {
      const isEditing = editingToolId !== null;
      await recipeToolApi.save(recipe.id, editingToolId, toolName);
      feedback.succeed(isEditing ? "Recipe tool updated successfully." : "Recipe tool added successfully.");
      resetForm();
      await list.reload();
    } catch (error) {
      feedback.fail(error, "Recipe tool could not be saved.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(toolId: number) {
    feedback.clear();

    try {
      await recipeToolApi.remove(recipe.id, toolId);
      feedback.succeed("Recipe tool deleted successfully.");

      if (editingToolId === toolId) {
        resetForm();
      }

      await list.reload();
    } catch (error) {
      feedback.fail(error, "Recipe tool could not be deleted.");
    }
  }

  return (
    <>
      <form className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto]" onSubmit={handleSubmit}>
        <div>
          <label className="form-label" htmlFor="tool-name">Tool name</label>
          <input id="tool-name" type="text" value={toolName} onChange={(event) => setToolName(event.target.value)} required className="form-input" />
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <button type="submit" disabled={isSubmitting} className="primary-button">
            {isSubmitting ? "Saving..." : editingToolId !== null ? "Update Tool" : "Add Tool"}
          </button>
          {editingToolId !== null && (
            <button type="button" onClick={resetForm} className="secondary-button">Cancel</button>
          )}
        </div>
      </form>

      <ListState isLoading={list.isLoading} isEmpty={list.items.length === 0} loadingText="Loading recipe tools..." emptyText="No tools added to this recipe.">
        <div className="mt-5 space-y-3">
          {list.items.map((tool) => (
            <article key={tool.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="font-semibold text-slate-950">{tool.name}</h3>

                <div className="flex gap-2">
                  <button type="button" onClick={() => startEditing(tool)} className="secondary-button px-3 py-1 text-xs">Update</button>
                  <button type="button" onClick={() => handleDelete(tool.id)} className="danger-button px-3 py-1 text-xs">Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </ListState>
    </>
  );
}
