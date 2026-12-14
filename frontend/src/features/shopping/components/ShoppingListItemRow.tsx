"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import type { ShoppingListItem, Unit } from "@/lib/api/types";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";
import type { ShoppingListItemChanges } from "../api";
import { formatItemAmount, getItemName } from "../format";
import UnitSelect from "./UnitSelect";

type ShoppingListItemRowProps = {
  item: ShoppingListItem;
  units: Unit[];
  onToggle: (itemId: number) => void;
  onUpdate: (itemId: number, changes: ShoppingListItemChanges) => Promise<boolean>;
  onDelete: (itemId: number) => Promise<unknown>;
};

export default function ShoppingListItemRow({ item, units, onToggle, onUpdate, onDelete }: ShoppingListItemRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [unitId, setUnitId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const errors = useFormErrors(["quantity"] as const);

  function startEditing() {
    errors.reset();
    setQuantity(item.quantity?.toString() ?? "");
    setUnitId(item.unitId?.toString() ?? "");
    setIsEditing(true);
  }

  async function save() {
    if (!errors.check({ quantity }, { quantity: [rules.number(0.01, "Use a quantity above 0, or leave it empty.")] })) {
      return;
    }

    setIsSaving(true);

    try {
      const saved = await onUpdate(item.id, {
        quantity: quantity ? Number(quantity) : null,
        unitId: unitId ? Number(unitId) : null
      });

      if (saved) {
        setIsEditing(false);
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function remove() {
    setIsDeleting(true);

    try {
      await onDelete(item.id);
    } finally {
      setIsDeleting(false);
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
          <Button variant="secondary" size="sm" onClick={startEditing}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={remove} isLoading={isDeleting} loadingText="Deleting...">
            Delete
          </Button>
        </div>
      </div>

      {isEditing && (
        <div className="grid gap-3 rounded-md bg-slate-50 p-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-start">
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
          <Button onClick={save} isLoading={isSaving} loadingText="Saving..." className="sm:mt-7">
            Save
          </Button>
          <Button variant="secondary" onClick={() => setIsEditing(false)} disabled={isSaving} className="sm:mt-7">
            Cancel
          </Button>
        </div>
      )}
    </li>
  );
}
