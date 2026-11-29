"use client";

import { useMemo } from "react";
import type { Ingredient } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import { useFeedback } from "@/lib/use-feedback";
import { ingredientApi, ingredientCategoryApi, ingredientNames, type IngredientInput } from "@/features/catalog/api";
import CrudSection from "../components/CrudSection";
import type { FieldConfig } from "../components/FormField";
import ItemText from "../components/ItemText";
import ScreenHeading from "../components/ScreenHeading";

export default function IngredientsScreen() {
  const feedback = useFeedback();
  const ingredientCategories = useAsyncList(ingredientCategoryApi.list, (error) =>
    feedback.fail(error, "Ingredient categories could not be loaded.")
  );

  const fields = useMemo<FieldConfig[][]>(
    () => [
      [{ name: "name", label: "Name", required: true }],
      [
        {
          name: "ingredientCategoryId",
          label: "Ingredient category",
          type: "select",
          required: true,
          placeholderOption: "Select ingredient category",
          options: ingredientCategories.items.map((category) => ({ value: String(category.id), label: category.name }))
        }
      ],
      [{ name: "description", label: "Description", type: "textarea" }],
      [{ name: "imageUrl", label: "Image URL" }]
    ],
    [ingredientCategories.items]
  );

  return (
    <section className="page-section">
      <ScreenHeading
        title="Ingredients"
        description="Ingredients that recipes and shopping lists can use."
        feedback={feedback}
      />

      <CrudSection<Ingredient, IngredientInput>
        idPrefix="ingredient"
        names={ingredientNames}
        api={ingredientApi}
        fieldRows={fields}
        emptyForm={{ name: "", ingredientCategoryId: "", description: "", imageUrl: "" }}
        toForm={(ingredient) => ({
          name: ingredient.name,
          ingredientCategoryId: String(ingredient.ingredientCategoryId),
          description: ingredient.description ?? "",
          imageUrl: ingredient.imageUrl ?? ""
        })}
        toInput={(form) => ({
          name: form.name,
          description: form.description,
          imageUrl: form.imageUrl,
          ingredientCategoryId: Number(form.ingredientCategoryId)
        })}
        renderDetails={(ingredient) => (
          <ItemText title={ingredient.name} description={ingredient.description} tag={ingredient.ingredientCategoryName} />
        )}
        feedback={feedback}
      />
    </section>
  );
}
