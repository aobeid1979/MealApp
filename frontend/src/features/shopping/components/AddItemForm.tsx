"use client";

import { FormEvent, useState } from "react";
import type { Ingredient, Unit } from "@/lib/api/types";
import Button from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";
import UnitSelect from "./UnitSelect";

type AddItemFormProps = {
  shoppingListId: number;
  ingredients: Ingredient[];
  units: Unit[];
  /** Resolves to true when the item was added. */
  onAdd: (name: string, quantity: string, unitId: string) => Promise<boolean>;
};

/** Adds an ingredient (picked from suggestions) or any custom item. Each list has its own form. */
export default function AddItemForm({ shoppingListId, ingredients, units, onAdd }: AddItemFormProps) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unitId, setUnitId] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const errors = useFormErrors(["name", "quantity"] as const);
  const suggestionsId = `shopping-list-ingredients-${shoppingListId}`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const isValid = errors.check(
      { name, quantity },
      {
        name: [rules.required("Enter an item, for example milk.")],
        quantity: [rules.number(0.01, "Use a quantity above 0, or leave it empty.")]
      }
    );

    if (!isValid) {
      return;
    }

    setIsAdding(true);

    try {
      if (await onAdd(name, quantity, unitId)) {
        setName("");
        setQuantity("");
        setUnitId("");
      }
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <form className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4" onSubmit={handleSubmit} noValidate>
      <h3 className="text-sm font-semibold text-slate-900">Add item</h3>
      <div className="mt-3 grid gap-3 md:grid-cols-[1.5fr_1fr_1fr_auto] md:items-start">
        <div>
          <TextField
            label="Item"
            type="text"
            list={suggestionsId}
            value={name}
            error={errors.fieldErrors.name}
            onChange={(event) => {
              setName(event.target.value);
              errors.clearField("name");
            }}
            placeholder="Search ingredient or type custom item"
          />
          <datalist id={suggestionsId}>
            {ingredients.map((ingredient) => (
              <option key={ingredient.id} value={ingredient.name} />
            ))}
          </datalist>
        </div>
        <TextField
          label="Quantity"
          type="number"
          min="0.01"
          step="0.01"
          value={quantity}
          error={errors.fieldErrors.quantity}
          onChange={(event) => {
            setQuantity(event.target.value);
            errors.clearField("quantity");
          }}
        />
        <label className="form-label">
          Unit
          <UnitSelect units={units} value={unitId} onChange={setUnitId} />
        </label>
        <Button type="submit" isLoading={isAdding} loadingText="Adding..." className="md:mt-7">
          Add
        </Button>
      </div>
    </form>
  );
}
