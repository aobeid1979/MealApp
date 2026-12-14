import { ReactNode, useId, type Ref, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

type FieldShellProps = {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
};

// Label above, control, then either the error (red) or the hint (grey) below.
function FieldShell({ id, label, hint, error, children }: FieldShellProps) {
  return (
    <div>
      <label className="form-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-message`} className="form-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-message`} className="form-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type FieldProps = { label: ReactNode; hint?: ReactNode; error?: ReactNode };

function controlProps(id: string, field: FieldProps, className?: string) {
  return {
    id,
    className: ["form-input", className].filter(Boolean).join(" "),
    "aria-invalid": field.error ? true : undefined,
    "aria-describedby": field.error || field.hint ? `${id}-message` : undefined
  };
}

/** A text, email, password, number or date input with its label, hint and error. */
export function TextField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: FieldProps & InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error}>
      <input {...props} {...controlProps(fieldId, { label, hint, error }, className)} />
    </FieldShell>
  );
}

export function TextareaField({ label, hint, error, id, className, ...props }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error}>
      <textarea rows={4} {...props} {...controlProps(fieldId, { label, hint, error }, className)} />
    </FieldShell>
  );
}

type Option = { value: string; label: string };

export function SelectField({
  label,
  hint,
  error,
  id,
  className,
  options,
  placeholder,
  children,
  ...props
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement> & { options?: Option[]; placeholder?: string }) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error}>
      <select {...props} {...controlProps(fieldId, { label, hint, error }, className)}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {/* Options can also be written out as children. */}
        {children}
      </select>
    </FieldShell>
  );
}

/** A checkbox with its label to the right. */
export function CheckboxField({ label, hint, id, ...props }: Omit<FieldProps, "error"> & InputHTMLAttributes<HTMLInputElement>) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div>
      <label htmlFor={fieldId} className="flex items-center gap-2 text-sm text-neutral-800">
        <input type="checkbox" id={fieldId} className="form-checkbox" {...props} />
        {label}
      </label>
      {hint && <p className="form-hint ml-6">{hint}</p>}
    </div>
  );
}
