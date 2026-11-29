"use client";

import { ApiError } from "@/lib/api/client";
import type { Category, IngredientCategory } from "@/lib/api/types";
import { useFeedback } from "@/lib/use-feedback";
import {
  categoryApi,
  categoryNames,
  ingredientCategoryApi,
  ingredientCategoryNames,
  type CategoryInput
} from "@/features/catalog/api";
import CrudSection, { type FormValues } from "../components/CrudSection";
import type { FieldConfig } from "../components/FormField";
import ItemText from "../components/ItemText";
import ScreenHeading from "../components/ScreenHeading";

const fields: FieldConfig[][] = [
  [{ name: "name", label: "Name", required: true }],
  [{ name: "description", label: "Description", type: "textarea" }]
];
const emptyForm: FormValues = { name: "", description: "" };
const toForm = (item: Category | IngredientCategory): FormValues => ({
  name: item.name,
  description: item.description ?? ""
});
const toInput = (form: FormValues): CategoryInput => ({ name: form.name, description: form.description });

// The server answers 409 with the number of recipes that still use the category.
function describeCategoryDeleteError(error: unknown) {
  if (error instanceof ApiError && error.status === 409) {
    const recipeCount = (error.result as { recipeCount?: unknown } | null)?.recipeCount;

    if (typeof recipeCount === "number") {
      return `This category cannot be deleted because ${recipeCount} ${recipeCount === 1 ? "recipe is" : "recipes are"} using it.`;
    }
  }

  return null;
}

export default function CategoriesScreen() {
  const feedback = useFeedback();

  return (
    <section className="page-section">
      <ScreenHeading
        title="Categories"
        description="Recipe categories group recipes; ingredient categories group the shopping list."
        feedback={feedback}
      />

      <CrudSection<Category, CategoryInput>
        idPrefix="category"
        names={categoryNames}
        api={categoryApi}
        fieldRows={fields}
        emptyForm={emptyForm}
        toForm={toForm}
        toInput={toInput}
        renderDetails={(category) => <ItemText title={category.name} description={category.description} />}
        describeDeleteError={describeCategoryDeleteError}
        feedback={feedback}
      />

      <CrudSection<IngredientCategory, CategoryInput>
        idPrefix="ingredient-category"
        names={ingredientCategoryNames}
        api={ingredientCategoryApi}
        fieldRows={fields}
        emptyForm={emptyForm}
        toForm={toForm}
        toInput={toInput}
        renderDetails={(category) => <ItemText title={category.name} description={category.description} />}
        feedback={feedback}
      />
    </section>
  );
}
