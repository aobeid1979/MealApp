"use client";

import { useCallback, useState } from "react";
import type { FieldErrors } from "@/lib/api/client";
import { splitSubmitError, validate, type Schema } from "@/lib/validation";

/** Moves keyboard focus to the first field that has an error, after React has shown the messages. */
function focusFirstInvalidField() {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  });
}

/**
 * The validation state of one form: a message under each invalid field, plus one message for the whole form.
 *
 *   const form = useFormErrors<"email" | "password">(["email", "password"]);
 *   if (!form.check(values, schema)) return;          // browser-side checks
 *   try { ... } catch (error) { form.fail(error, "Could not save."); }  // server answer
 *   <TextField error={form.fieldErrors.email} onChange={() => form.clearField("email")} />
 *   <FormError message={form.formError} />
 */
export function useFormErrors<Field extends string>(fields: readonly Field[]) {
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const check = useCallback((values: Record<Field, string>, schema: Schema<Field>) => {
    const errors = validate(values, schema) as Partial<Record<Field, string>>;
    setFieldErrors(errors);
    setFormError(null);

    if (Object.keys(errors).length > 0) {
      focusFirstInvalidField();
      return false;
    }

    return true;
  }, []);

  const fail = useCallback(
    (error: unknown, fallback: string) => {
      const result = splitSubmitError(error, fields, fallback);
      setFieldErrors(result.fieldErrors as Partial<Record<Field, string>>);
      setFormError(result.formError);

      if (Object.keys(result.fieldErrors).length > 0) {
        focusFirstInvalidField();
      }
    },
    // The field list is fixed for the life of a form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const clearField = useCallback((field: Field) => {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setFieldErrors({});
    setFormError(null);
  }, []);

  return { fieldErrors, formError, check, fail, clearField, reset, setFormError };
}

export type { FieldErrors };
