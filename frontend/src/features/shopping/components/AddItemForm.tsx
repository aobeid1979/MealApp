"use client";

import { FormEvent, useState } from "react";
import type { Ingredient, Unit } from "@/lib/api/types";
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
  const suggestionsId = `shopping-list-ingredients-${shoppingListId}`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    <form className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4" onSubmit={handleSubmit}>
      <h3 className="text-sm font-semibold text-slate-900">Add item</h3>
      <div className="mt-3 grid gap-3 md:grid-cols-[1.5fr_1fr_1fr_auto] md:items-end">
        <label className="form-label">
          Item
          <input
            type="text"
            list={suggestionsId}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="form-input"
            placeholder="Search ingredient or type custom item"
          />
          <datalist id={suggestionsId}>
            {ingredients.map((ingredient) => (
              <option key={ingredient.id} value={ingredient.name} />
            ))}
          </datalist>
        </label>
        <label className="form-label">
          Quantity
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            className="form-input"
          />
        </label>
        <label className="form-label">
          Unit
          <UnitSelect units={units} value={unitId} onChange={setUnitId} />
        </label>
        <button type="submit" disabled={isAdding || !name.trim()} className="primary-button">
          {isAdding ? "Adding..." : "Add"}
        </button>
      </div>
    </form>
  );
}
