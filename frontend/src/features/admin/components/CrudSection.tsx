"use client";

import { FormEvent, ReactNode, useState } from "react";
import Button from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import FormError from "@/components/ui/FormError";
import { DataState } from "@/components/ui/States";
import type { CrudApi, CrudNames } from "@/features/catalog/api";
import { useAsyncList } from "@/lib/use-async-list";
import { useFeedback } from "@/lib/use-feedback";
import { useFormErrors } from "@/lib/use-form-errors";
import type { Schema } from "@/lib/validation";
import FormField, { fieldRules, type FieldConfig } from "./FormField";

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
  /** The item's name, used in button labels for screen readers and in the delete question. */
  getName: (item: T) => string;
  /** What else disappears when an item is deleted. Defaults to "This cannot be undone." */
  deleteWarning?: string;
  /** The text shown for one item in the list. */
  renderDetails: (item: T) => ReactNode;
  /** More buttons for one item, next to Update and Delete. */
  renderExtraActions?: (item: T) => ReactNode;
  /** A clearer message for a failed delete, or null to use the server's message. */
  describeDeleteError?: (error: unknown) => string | null;
  onItemsChange?: (items: T[]) => void;
  onDeleted?: (id: number) => void;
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
  getName,
  deleteWarning = "This cannot be undone.",
  renderDetails,
  renderExtraActions,
  describeDeleteError,
  onItemsChange,
  onDeleted
}: CrudSectionProps<T, TInput>) {
  const feedback = useFeedback();
  const confirm = useConfirm();
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const fields = fieldRows.flat();
  const errors = useFormErrors(fields.map((field) => field.name));
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const list = useAsyncList(
    async () => {
      const items = await api.list();
      onItemsChange?.(items);
      return items;
    },
    `${names.plural} could not be loaded.`
  );
  const lowerSingular = names.singular.charAt(0).toLowerCase() + names.singular.slice(1);
  const lowerPlural = names.plural.charAt(0).toLowerCase() + names.plural.slice(1);

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    errors.reset();
  }

  function startEditing(item: T) {
    errors.reset();
    setEditingId(item.id);
    setForm(toForm(item));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const schema: Schema<string> = Object.fromEntries(fields.map((field) => [field.name, fieldRules(field)]));

    if (!errors.check(form, schema)) {
      return;
    }

    setIsSubmitting(true);

    try {
      const isEditing = editingId !== null;

      if (isEditing) {
        await api.update(editingId, toInput(form));
      } else {
        await api.create(toInput(form));
      }

      feedback.succeed(`${names.singular} ${isEditing ? "updated" : "created"}.`);
      resetForm();
      await list.reload();
    } catch (error) {
      errors.fail(error, `${names.singular} could not be saved.`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(item: T) {
    const id = item.id;
    const confirmed = await confirm({
      title: `Delete the ${lowerSingular} “${getName(item)}”?`,
      message: deleteWarning,
      confirmLabel: `Delete ${lowerSingular}`,
      tone: "danger"
    });

    if (!confirmed) {
      return;
    }

    setDeletingId(id);

    try {
      await api.remove(id);
      feedback.succeed(`${names.singular} deleted.`);

      if (editingId === id) {
        resetForm();
      }

      onDeleted?.(id);
      await list.reload();
    } catch (error) {
      const description = describeDeleteError?.(error);
      feedback.fail(description ? new Error(description) : error, `${names.singular} could not be deleted.`);
    } finally {
      setDeletingId(null);
    }
  }

  const actionTitle = `${editingId !== null ? "Update" : "Create"} ${names.singular}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <section className="app-card p-6">
        <h2 className="text-xl font-semibold tracking-normal">{actionTitle}</h2>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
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
                  error={errors.fieldErrors[field.name]}
                  onChange={(value) => {
                    setForm((current) => ({ ...current, [field.name]: value }));
                    errors.clearField(field.name);
                  }}
                />
              ))}
            </div>
          ))}

          <FormError message={errors.formError} />

          <div className="flex flex-wrap gap-3">
            <Button type="submit" isLoading={isSubmitting} loadingText="Saving...">
              {actionTitle}
            </Button>

            {editingId !== null && (
              <Button variant="secondary" onClick={resetForm}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </section>

      <section className="app-card p-6">
        <h2 className="text-xl font-semibold tracking-normal">{names.plural}</h2>

        <div className="mt-5">
        <DataState
          variant="inline"
          isLoading={list.isLoading}
          error={list.error}
          onRetry={() => void list.reload()}
          isEmpty={list.items.length === 0}
          loadingLabel={`Loading ${lowerPlural}...`}
          errorTitle={`${names.plural} could not be loaded`}
          emptyTitle={`No ${lowerPlural} yet`}
          emptyDescription={`Use the form to create the first ${lowerSingular}.`}
        >
          <div className="admin-list-scroll">
            {list.items.map((item) => (
              <article key={item.id} className="admin-list-item">
                {/* Side by side when the list is wide (phones in landscape, tablets, very wide screens);
                    stacked when the list shares the row with the form and is narrow. */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:flex-col lg:justify-start 2xl:flex-row 2xl:justify-between">
                  <div className="min-w-0">{renderDetails(item)}</div>

                  <div className="admin-list-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => startEditing(item)}
                      aria-label={`Update ${lowerSingular} ${getName(item)}`}
                    >
                      Update
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleDelete(item)}
                      isLoading={deletingId === item.id}
                      loadingText="Deleting..."
                      aria-label={`Delete ${lowerSingular} ${getName(item)}`}
                    >
                      Delete
                    </Button>
                    {renderExtraActions?.(item)}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </DataState>
        </div>
      </section>
    </div>
  );
}
