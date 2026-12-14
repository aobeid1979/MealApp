"use client";

import { FormEvent, useState } from "react";
import Button from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import { TextField } from "@/components/ui/Field";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";
import type { ShoppingList } from "@/lib/api/types";
import type { ShoppingListsState } from "../useShoppingLists";
import { formatDate, visibleItems } from "../format";
import AddItemForm from "./AddItemForm";
import { NoShoppingListItems } from "./EmptyStates";
import GroupedItemsView from "./GroupedItemsView";
import ShoppingListItemRow from "./ShoppingListItemRow";

type ShoppingListCardProps = {
  list: ShoppingList;
  state: ShoppingListsState;
};

export default function ShoppingListCard({ list, state }: ShoppingListCardProps) {
  const confirm = useConfirm();
  const [isRenaming, setIsRenaming] = useState(false);
  const [newName, setNewName] = useState(list.name);
  const [isGroupedOpen, setIsGroupedOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [isSavingName, setIsSavingName] = useState(false);
  const nameErrors = useFormErrors(["name"] as const);
  const shownItems = visibleItems(list.items, state.hideCompleted);
  const allCompleted = list.items.length > 0 && list.items.every((item) => item.isChecked);
  // Changes whenever an item changes, so the grouped view reloads itself.
  const itemsVersion = list.items.map((item) => `${item.id}:${item.isChecked}:${item.quantity}:${item.unitId}`).join(",");

  function startRenaming() {
    nameErrors.reset();
    setNewName(list.name);
    setIsRenaming(true);
  }

  async function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const isValid = nameErrors.check(
      { name: newName },
      { name: [rules.required("Give the list a name."), rules.maxLength(100, "Use at most 100 characters.")] }
    );

    if (!isValid) {
      return;
    }

    setIsSavingName(true);

    try {
      if (await state.renameList(list.id, newName.trim())) {
        setIsRenaming(false);
      }
    } finally {
      setIsSavingName(false);
    }
  }

  async function clearItems() {
    const confirmed = await confirm({
      title: "Clear this shopping list?",
      message: `All items in "${list.name}" will be removed.`,
      confirmLabel: "Clear list",
      tone: "danger"
    });

    if (!confirmed) {
      return;
    }

    setIsClearing(true);

    try {
      await state.clearItems(list.id);
    } finally {
      setIsClearing(false);
    }
  }

  async function deleteList() {
    const confirmed = await confirm({
      title: "Delete this shopping list?",
      message: `"${list.name}" and all its items will be deleted. This cannot be undone.`,
      confirmLabel: "Delete list",
      tone: "danger"
    });

    if (confirmed) {
      await state.deleteList(list.id);
    }
  }

  return (
    <article className="app-card p-5">
      <div className="flex flex-col gap-1 border-b border-slate-100 pb-4">
        <h2 className="text-xl font-semibold tracking-normal">{list.name}</h2>
        <p className="text-sm text-slate-600">Created {formatDate(list.createdAt)}</p>
        <button
          type="button"
          onClick={() => setIsGroupedOpen((open) => !open)}
          aria-expanded={isGroupedOpen}
          className="secondary-button mt-3 w-fit"
        >
          {isGroupedOpen ? "Hide Grouped View" : "Grouped View"}
        </button>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={startRenaming} className="secondary-button px-3 py-1 text-xs">Rename</button>
          <button type="button" onClick={() => state.setAllChecked(list.id, true)} className="secondary-button px-3 py-1 text-xs">Check All</button>
          <button type="button" onClick={() => state.setAllChecked(list.id, false)} className="secondary-button px-3 py-1 text-xs">Uncheck All</button>
          <button type="button" onClick={() => state.clearChecked(list.id)} className="secondary-button px-3 py-1 text-xs">Clear Checked</button>
          <Button
            variant="danger"
            size="sm"
            onClick={clearItems}
            disabled={list.items.length === 0}
            isLoading={isClearing}
            loadingText="Clearing..."
          >
            Clear Shopping List
          </Button>
          <button type="button" onClick={deleteList} className="danger-button px-3 py-1 text-xs">Delete List</button>
        </div>

        {isRenaming && (
          <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto] sm:items-start" onSubmit={rename} noValidate>
            <TextField
              label="New name"
              value={newName}
              error={nameErrors.fieldErrors.name}
              onChange={(event) => {
                setNewName(event.target.value);
                nameErrors.clearField("name");
              }}
            />
            <Button type="submit" isLoading={isSavingName} loadingText="Saving..." className="sm:mt-7">Save</Button>
            <Button variant="secondary" onClick={() => setIsRenaming(false)} disabled={isSavingName} className="sm:mt-7">Cancel</Button>
          </form>
        )}
      </div>

      <AddItemForm
        shoppingListId={list.id}
        ingredients={state.ingredients}
        units={state.units}
        onAdd={(name, quantity, unitId) => state.addItem(list.id, name, quantity, unitId)}
      />

      {isGroupedOpen && (
        <GroupedItemsView
          key={itemsVersion}
          shoppingListId={list.id}
          hideCompleted={state.hideCompleted}
        />
      )}

      {state.hideCompleted && allCompleted && (
        <p className="mt-4 text-sm text-slate-600">
          All items are completed. Turn off “Hide completed items” to view them.
        </p>
      )}

      {list.items.length === 0 ? (
        <NoShoppingListItems />
      ) : (
        <ul className="mt-4 space-y-3">
          {shownItems.map((item) => (
            <ShoppingListItemRow
              key={item.id}
              item={item}
              units={state.units}
              onToggle={state.toggleItem}
              onUpdate={state.updateItem}
              onDelete={state.deleteItem}
            />
          ))}
        </ul>
      )}
    </article>
  );
}
