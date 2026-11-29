// Date helpers. Calendar dates ("2026-11-30") are handled without time zones, so they never shift a day.

/** "2026-11-30" from "2026-11-30" or "2026-11-30T00:00:00", without converting to UTC. */
export function toDateInputValue(value: string) {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);

  if (match) {
    return match[1];
  }

  const date = new Date(value);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${date.getFullYear()}-${month}-${day}`;
}

/** "Nov 30, 2026" for a calendar date, read as a local date. */
export function formatCalendarDate(value: string) {
  const [year, month, day] = toDateInputValue(value).split("-").map(Number);
  return formatDate(new Date(year, month - 1, day));
}

/** "Nov 30, 2026" for a moment in time, such as when something was created. */
export function formatDate(value: string | Date) {
  return new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "numeric" }).format(
    typeof value === "string" ? new Date(value) : value
  );
}
