"use client";

import { useState } from "react";
import type { ShoppingListItem, Unit } from "@/lib/api/types";
import type { ShoppingListItemChanges } from "../api";
import { formatItemAmount, getItemName } from "../format";
import UnitSelect from "./UnitSelect";

type ShoppingListItemRowProps = {
  item: ShoppingListItem;
  units: Unit[];
  onToggle: (itemId: number) => void;
  onUpdate: (itemId: number, changes: ShoppingListItemChanges) => Promise<boolean>;
  onDelete: (itemId: number) => void;
};

export default function ShoppingListItemRow({ item, units, onToggle, onUpdate, onDelete }: ShoppingListItemRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [unitId, setUnitId] = useState("");

  function startEditing() {
    setQuantity(item.quantity?.toString() ?? "");
    setUnitId(item.unitId?.toString() ?? "");
    setIsEditing(true);
  }

  async function save() {
    const saved = await onUpdate(item.id, {
      quantity: quantity ? Number(quantity) : null,
      unitId: unitId ? Number(unitId) : null
    });

    if (saved) {
      setIsEditing(false);
    }
  }

  return (
    <li className="space-y-3 border-b border-slate-100 pb-3 text-sm last:border-b-0 last:pb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={item.isChecked}
            onChange={() => onToggle(item.id)}
            className="h-4 w-4 rounded border-slate-300 text-emerald-700"
          />
          <span className={item.isChecked ? "font-medium text-slate-400 line-through" : "font-medium text-slate-800"}>
            {getItemName(item)}
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-slate-600">{formatItemAmount(item)}</span>
          <button type="button" onClick={startEditing} className="secondary-button px-3 py-1 text-xs">
            Edit
          </button>
          <button type="button" onClick={() => onDelete(item.id)} className="danger-button px-3 py-1 text-xs">
            Delete
          </button>
        </div>
      </div>

      {isEditing && (
        <div className="grid gap-3 rounded-md bg-slate-50 p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            className="form-input mt-0"
            aria-label="Quantity"
          />
          <UnitSelect units={units} value={unitId} onChange={setUnitId} ariaLabel="Unit" className="form-input mt-0" />
          <button type="button" onClick={save} className="primary-button px-3">
            Save
          </button>
          <button type="button" onClick={() => setIsEditing(false)} className="secondary-button px-3">
            Cancel
          </button>
        </div>
      )}
    </li>
  );
}
