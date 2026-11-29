import type { Unit } from "@/lib/api/types";

type UnitSelectProps = {
  units: Unit[];
  value: string;
  onChange: (value: string) => void;
  id?: string;
  ariaLabel?: string;
  className?: string;
};

export default function UnitSelect({ units, value, onChange, id, ariaLabel, className = "form-input" }: UnitSelectProps) {
  return (
    <select id={id} value={value} onChange={(event) => onChange(event.target.value)} aria-label={ariaLabel} className={className}>
      <option value="">No unit</option>
      {units.map((unit) => (
        <option key={unit.id} value={unit.id}>
          {unit.name} ({unit.shortName})
        </option>
      ))}
    </select>
  );
}
