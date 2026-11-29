"use client";

import { FormEvent, ReactNode, useState } from "react";
import ListState from "@/components/ui/ListState";
import type { CrudApi, CrudNames } from "@/features/catalog/api";
import { useAsyncList } from "@/lib/use-async-list";
import type { useFeedback } from "@/lib/use-feedback";
import FormField, { type FieldConfig } from "./FormField";

export type FormValues = Record<string, string>;

type CrudSectionProps<T extends { id: number }, TInput> = {
  /** Prefix for the form's element ids, for example "unit". */
  idPrefix: string;
  names: CrudNames;
  api: CrudApi<T, TInput>;
  /** Each inner array is one row of the form; rows with several fields are shown side by side. */
  fieldRows: FieldConfig[][];
  emptyForm: FormValues;
  toForm: (item: T) => FormValues;
  toInput: (form: FormValues) => TInput;
  /** The text shown for one item in the list. */
  renderDetails: (item: T) => ReactNode;
  /** More buttons for one item, next to Update and Delete. */
  renderExtraActions?: (item: T) => ReactNode;
  /** A clearer message for a failed delete, or null to use the server's message. */
  describeDeleteError?: (error: unknown) => string | null;
  onItemsChange?: (items: T[]) => void;
  onDeleted?: (id: number) => void;
  feedback: ReturnType<typeof useFeedback>;
};

/** A create/update form and a list with Update and Delete buttons for one kind of item. */
export default function CrudSection<T extends { id: number }, TInput>({
  idPrefix,
  names,
  api,
  fieldRows,
  emptyForm,
  toForm,
  toInput,
  renderDetails,
  renderExtraActions,
  describeDeleteError,
  onItemsChange,
  onDeleted,
  feedback
}: CrudSectionProps<T, TInput>) {
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const list = useAsyncList(
    async () => {
      const items = await api.list();
      onItemsChange?.(items);
      return items;
    },
    (error) => feedback.fail(error, `${names.plural} could not be loaded.`)
  );
  const lowerSingular = names.singular.charAt(0).toLowerCase() + names.singular.slice(1);
  const lowerPlural = names.plural.charAt(0).toLowerCase() + names.plural.slice(1);

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  function startEditing(item: T) {
    feedback.clear();
    setEditingId(item.id);
    setForm(toForm(item));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    feedback.clear();
    setIsSubmitting(true);

    try {
      const isEditing = editingId !== null;

      if (isEditing) {
        await api.update(editingId, toInput(form));
      } else {
        await api.create(toInput(form));
      }

      feedback.succeed(`${names.singular} ${isEditing ? "updated" : "created"} successfully.`);
      resetForm();
      await list.reload();
    } catch (error) {
      feedback.fail(error, `${names.singular} could not be saved.`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    feedback.clear();

    try {
      await api.remove(id);
      feedback.succeed(`${names.singular} deleted successfully.`);

      if (editingId === id) {
        resetForm();
      }

      onDeleted?.(id);
      await list.reload();
    } catch (error) {
      const description = describeDeleteError?.(error);
      feedback.fail(description ? new Error(description) : error, `${names.singular} could not be deleted.`);
    }
  }

  const actionTitle = `${editingId !== null ? "Update" : "Create"} ${names.singular}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <section className="app-card p-6">
        <h2 className="text-xl font-semibold tracking-normal">{actionTitle}</h2>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          {fieldRows.map((row) => (
            <div
              key={row.map((field) => field.name).join("-")}
              className={row.length > 1 ? `grid gap-4 ${row.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}` : undefined}
            >
              {row.map((field) => (
                <FormField
                  key={field.name}
                  id={`${idPrefix}-${field.name}`}
                  field={field}
                  value={form[field.name] ?? ""}
                  onChange={(value) => setForm((current) => ({ ...current, [field.name]: value }))}
                />
              ))}
            </div>
          ))}

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={isSubmitting} className="primary-button">
              {isSubmitting ? "Saving..." : actionTitle}
            </button>

            {editingId !== null && (
              <button type="button" onClick={resetForm} className="secondary-button">
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="app-card p-6">
        <h2 className="text-xl font-semibold tracking-normal">{names.plural}</h2>

        <ListState
          isLoading={list.isLoading}
          isEmpty={list.items.length === 0}
          loadingText={`Loading ${lowerPlural}...`}
          emptyText={`No ${lowerPlural} found.`}
        >
          <div className="admin-list-scroll">
            {list.items.map((item) => (
              <article key={item.id} className="admin-list-item">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">{renderDetails(item)}</div>

                  <div className="admin-list-actions">
                    <button
                      type="button"
                      onClick={() => startEditing(item)}
                      className="secondary-button admin-list-button"
                      aria-label={`Update ${lowerSingular}`}
                    >
                      Update
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="danger-button admin-list-button"
                      aria-label={`Delete ${lowerSingular}`}
                    >
                      Delete
                    </button>
                    {renderExtraActions?.(item)}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </ListState>
      </section>
    </div>
  );
}
