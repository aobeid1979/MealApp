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
  onChange: (value: string) => void;
};

export default function FormField({ id, field, value, onChange }: FormFieldProps) {
  return (
    <div>
      <label className="form-label" htmlFor={id}>
        {field.label}
      </label>

      {field.type === "textarea" ? (
        <textarea
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={field.rows ?? 4}
          required={field.required}
          className="form-input"
        />
      ) : field.type === "select" ? (
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={field.required}
          className="form-input"
        >
          <option value="">{field.placeholderOption ?? "Select"}</option>
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={field.type === "number" ? "number" : "text"}
          min={field.min}
          step={field.step}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={field.required}
          className="form-input"
        />
      )}
    </div>
  );
}
