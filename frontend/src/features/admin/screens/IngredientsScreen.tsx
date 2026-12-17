"use client";

import { useMemo } from "react";
import type { Ingredient } from "@/lib/api/types";
import { useAsyncList } from "@/lib/use-async-list";
import { ingredientApi, ingredientCategoryApi, ingredientNames, type IngredientInput } from "@/features/catalog/api";
import CrudSection from "../components/CrudSection";
import type { FieldConfig } from "../components/FormField";
import ItemText from "../components/ItemText";
import LookupWarning from "../components/LookupWarning";
import ScreenHeading from "../components/ScreenHeading";

export default function IngredientsScreen() {
  const ingredientCategories = useAsyncList(ingredientCategoryApi.list, "Ingredient categories could not be loaded.");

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
      />

      <LookupWarning lookups={[{ label: "Ingredient categories", ...ingredientCategories }]} />

      <CrudSection<Ingredient, IngredientInput>
        idPrefix="ingredient"
        names={ingredientNames}
        getName={(ingredient) => ingredient.name}
        deleteWarning="It is also removed from every recipe that uses it. This cannot be undone."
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
      />
    </section>
  );
}
