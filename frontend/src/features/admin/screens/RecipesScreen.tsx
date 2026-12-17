"use client";

import { useMemo, useState } from "react";
import type { Recipe } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import { categoryApi, ingredientApi, unitApi } from "@/features/catalog/api";
import { recipeApi, recipeNames, type RecipeInput } from "@/features/recipes/api";
import CrudSection from "../components/CrudSection";
import type { FieldConfig } from "../components/FormField";
import ItemText from "../components/ItemText";
import LookupWarning from "../components/LookupWarning";
import RecipeIngredientsPanel from "../components/RecipeIngredientsPanel";
import RecipeStepsPanel from "../components/RecipeStepsPanel";
import RecipeToolsPanel from "../components/RecipeToolsPanel";
import ScreenHeading from "../components/ScreenHeading";

export default function RecipesScreen() {
  const categories = useAsyncList(categoryApi.list, "Categories could not be loaded.");
  const ingredients = useAsyncList(ingredientApi.list, "Ingredients could not be loaded.");
  const units = useAsyncList(unitApi.list, "Units could not be loaded.");
  const [ingredientsRecipe, setIngredientsRecipe] = useState<Recipe | null>(null);
  const [stepsRecipe, setStepsRecipe] = useState<Recipe | null>(null);
  const [toolsRecipe, setToolsRecipe] = useState<Recipe | null>(null);

  const fields = useMemo<FieldConfig[][]>(
    () => [
      [
        { name: "title", label: "Title", required: true },
        {
          name: "categoryId",
          label: "Category",
          type: "select",
          required: true,
          placeholderOption: "Select category",
          options: categories.items.map((category) => ({ value: String(category.id), label: category.name }))
        }
      ],
      [{ name: "description", label: "Description", type: "textarea", rows: 3 }],
      [{ name: "imageUrl", label: "Image URL" }],
      [
        { name: "preparationTimeMinutes", label: "Preparation time (minutes)", type: "number", min: "0", required: true },
        { name: "cookingTimeMinutes", label: "Cooking time (minutes)", type: "number", min: "0", required: true },
        { name: "servings", label: "Servings", type: "number", min: "1", required: true }
      ]
    ],
    [categories.items]
  );

  function forgetRecipe(recipeId: number) {
    const keepOthers = (current: Recipe | null) => (current?.id === recipeId ? null : current);
    setIngredientsRecipe(keepOthers);
    setStepsRecipe(keepOthers);
    setToolsRecipe(keepOthers);
  }

  function choose(select: (recipe: Recipe) => void, recipe: Recipe) {
    select(recipe);
  }

  return (
    <section className="page-section">
      <ScreenHeading
        title="Recipes"
        description="Create recipes, then add their ingredients, steps and tools."
      />

      <LookupWarning
        lookups={[
          { label: "Categories", ...categories },
          { label: "Ingredients", ...ingredients },
          { label: "Units", ...units }
        ]}
      />

      <CrudSection<Recipe, RecipeInput>
        idPrefix="recipe"
        names={recipeNames}
        getName={(recipe) => recipe.title}
        deleteWarning="Its ingredients, steps and tools are deleted too, and it disappears from every user’s meal plans and favorites. This cannot be undone."
        api={recipeApi}
        fieldRows={fields}
        emptyForm={{
          title: "",
          categoryId: "",
          description: "",
          imageUrl: "",
          preparationTimeMinutes: "",
          cookingTimeMinutes: "",
          servings: ""
        }}
        toForm={(recipe) => ({
          title: recipe.title,
          categoryId: String(recipe.categoryId),
          description: recipe.description ?? "",
          imageUrl: recipe.imageUrl ?? "",
          preparationTimeMinutes: String(recipe.preparationTimeMinutes),
          cookingTimeMinutes: String(recipe.cookingTimeMinutes),
          servings: String(recipe.servings)
        })}
        toInput={(form) => ({
          title: form.title,
          description: form.description,
          imageUrl: form.imageUrl,
          preparationTimeMinutes: Number(form.preparationTimeMinutes),
          cookingTimeMinutes: Number(form.cookingTimeMinutes),
          servings: Number(form.servings),
          categoryId: Number(form.categoryId)
        })}
        renderDetails={(recipe) => <ItemText title={recipe.title} description={recipe.description} />}
        renderExtraActions={(recipe) => (
          <>
            <button type="button" onClick={() => choose(setIngredientsRecipe, recipe)} className="secondary-button admin-list-button">
              Manage Ingredients
            </button>
            <button type="button" onClick={() => choose(setStepsRecipe, recipe)} className="secondary-button admin-list-button">
              Manage Steps
            </button>
            <button type="button" onClick={() => choose(setToolsRecipe, recipe)} className="secondary-button admin-list-button">
              Manage Tools
            </button>
          </>
        )}
        onDeleted={forgetRecipe}
      />

      <RecipeIngredientsPanel recipe={ingredientsRecipe} ingredients={ingredients.items} units={units.items} />
      <RecipeStepsPanel recipe={stepsRecipe} />
      <RecipeToolsPanel recipe={toolsRecipe} />
    </section>
  );
}
