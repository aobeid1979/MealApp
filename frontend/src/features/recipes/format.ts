/** A cooking time for people: "45 min", "1 h", "1 h 20 min". */
export function formatMinutes(minutes: number) {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "0 min";
  }

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/**
 * An ingredient amount without floating-point noise: 3 → "3", 1.5 → "1.5",
 * 0.3333 → "0.33", 1.4999999 → "1.5".
 */
export function formatQuantity(quantity: number) {
  if (!Number.isFinite(quantity)) {
    return "";
  }

  const decimals = Math.abs(quantity) >= 10 ? 1 : 2;
  return String(Number(quantity.toFixed(decimals)));
}

/** Servings from a shared link (?servings=4), or null when missing or outside 1–50. */
export function servingsFromQuery(search: string) {
  const value = new URLSearchParams(search).get("servings");

  if (!value || !/^\d+$/.test(value)) {
    return null;
  }

  const servings = Number(value);
  return servings >= 1 && servings <= 50 ? servings : null;
}
