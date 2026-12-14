import { ApiError, getErrorMessage, type FieldErrors } from "@/lib/api/client";

/** One check for one field. Returns the message to show, or null when the value is fine. */
export type Rule = (value: string) => string | null;

/** The rules for each field of a form, checked in order; the first failing rule wins. */
export type Schema<Field extends string> = Partial<Record<Field, Rule[]>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const rules = {
  required: (message = "This field is required."): Rule => (value) => (value.trim() ? null : message),
  email: (message = "Enter a valid email address, for example name@example.com."): Rule => (value) =>
    !value.trim() || EMAIL_PATTERN.test(value.trim()) ? null : message,
  minLength: (length: number, message = `Use at least ${length} characters.`): Rule => (value) =>
    !value || value.length >= length ? null : message,
  maxLength: (length: number, message = `Use at most ${length} characters.`): Rule => (value) =>
    value.length <= length ? null : message,
  /** A number (decimals allowed) that is at least `min`. Empty values pass; add `required` for those. */
  number: (min: number, message = `Enter a number of at least ${min}.`): Rule => (value) => {
    if (!value.trim()) return null;
    const number = Number(value.replace(",", "."));
    return Number.isFinite(number) && number >= min ? null : message;
  },
  matches: (other: () => string, message: string): Rule => (value) => (value === other() ? null : message)
};

/** Checks every field and returns the first message for each field that failed. */
export function validate<Field extends string>(values: Record<Field, string>, schema: Schema<Field>): FieldErrors {
  const errors: FieldErrors = {};

  for (const field of Object.keys(schema) as Field[]) {
    for (const rule of schema[field] ?? []) {
      const message = rule(values[field] ?? "");

      if (message) {
        errors[field] = message;
        break;
      }
    }
  }

  return errors;
}

/**
 * Splits a failed submit into messages under fields and one message for the whole form.
 * Server messages for fields the form shows go under those fields; everything else goes to the form message.
 */
export function splitSubmitError(error: unknown, fields: readonly string[], fallback: string) {
  if (!(error instanceof ApiError)) {
    return { fieldErrors: {} as FieldErrors, formError: getErrorMessage(error, fallback) };
  }

  const fieldErrors: FieldErrors = {};

  for (const [field, message] of Object.entries(error.fieldErrors)) {
    if (fields.includes(field)) {
      fieldErrors[field] = message;
    }
  }

  const shownUnderFields = new Set(Object.values(fieldErrors));
  const rest = error.messages.filter((message) => !shownUnderFields.has(message));
  const formError =
    rest.length > 0 ? rest.join(" ") : Object.keys(fieldErrors).length > 0 ? null : error.message || fallback;

  return { fieldErrors, formError };
}
