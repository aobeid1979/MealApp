import { SelectField, TextareaField, TextField } from "@/components/ui/Field";
import { rules, type Rule } from "@/lib/validation";

export type FieldOption = { value: string; label: string };

export type FieldConfig = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "select";
  required?: boolean;
  min?: string;
  step?: string;
  rows?: number;
  options?: FieldOption[];
  /** First, empty choice of a select, for example "Select category". */
  placeholderOption?: string;
};

type FormFieldProps = {
  id: string;
  field: FieldConfig;
  value: string;
  error?: string;
  onChange: (value: string) => void;
};

/** The checks for one admin field, made from its settings (required, number, min). */
export function fieldRules(field: FieldConfig): Rule[] {
  const list: Rule[] = [];

  if (field.required) {
    list.push(rules.required(field.type === "select" ? `Choose ${field.label.toLowerCase()}.` : `${field.label} is required.`));
  }

  if (field.type === "number") {
    list.push(rules.number(Number(field.min ?? "0")));
  }

  return list;
}

/** One admin form field, drawn with the shared design-system fields. */
export default function FormField({ id, field, value, error, onChange }: FormFieldProps) {
  const common = {
    id,
    label: field.label,
    value,
    error,
    required: field.required
  };

  if (field.type === "textarea") {
    return <TextareaField {...common} rows={field.rows ?? 4} onChange={(event) => onChange(event.target.value)} />;
  }

  if (field.type === "select") {
    return (
      <SelectField
        {...common}
        placeholder={field.placeholderOption ?? "Select"}
        options={field.options ?? []}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  return (
    <TextField
      {...common}
      type={field.type === "number" ? "number" : "text"}
      min={field.min}
      step={field.step}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
