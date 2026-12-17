// Recipe browsing keeps its filters in the address bar, so a filtered list can be shared,
// bookmarked and restored with the Back button. These helpers read and write those values.

export type RecipeSort = "title" | "quickest" | "newest";

export type BrowseFilters = {
  search: string;
  categoryId: number | null;
  /** Preparation + cooking time, in minutes. */
  maxTotalMinutes: number | null;
  sort: RecipeSort;
  page: number;
};

export const SORT_OPTIONS: { value: RecipeSort; label: string }[] = [
  { value: "title", label: "Name (A–Z)" },
  { value: "quickest", label: "Quickest first" },
  { value: "newest", label: "Newest first" }
];

export const TIME_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: "Any time" },
  { value: 15, label: "15 min or less" },
  { value: 30, label: "30 min or less" },
  { value: 60, label: "1 hour or less" }
];

export const DEFAULT_FILTERS: BrowseFilters = { search: "", categoryId: null, maxTotalMinutes: null, sort: "title", page: 1 };

// A whole number of at least 1, or null for anything else ("abc", "0", "-2", "1.5").
function positiveInteger(value: string | null) {
  if (!value || !/^\d+$/.test(value)) {
    return null;
  }

  const number = Number(value);
  return number >= 1 && Number.isSafeInteger(number) ? number : null;
}

/** Reads the filters from the address bar. Unknown or broken values fall back to the defaults. */
export function readFilters(params: { get(name: string): string | null }): BrowseFilters {
  const sort = params.get("sort");

  return {
    search: (params.get("q") ?? "").trim().slice(0, 100),
    categoryId: positiveInteger(params.get("categoryId")),
    maxTotalMinutes: positiveInteger(params.get("time")),
    sort: sort === "quickest" || sort === "newest" ? sort : "title",
    page: positiveInteger(params.get("page")) ?? 1
  };
}

/** Writes the filters back as "?q=…&categoryId=…", leaving out defaults so addresses stay short. */
export function filtersToQuery(filters: BrowseFilters) {
  const params = new URLSearchParams();

  if (filters.search.trim()) params.set("q", filters.search.trim());
  if (filters.categoryId) params.set("categoryId", String(filters.categoryId));
  if (filters.maxTotalMinutes) params.set("time", String(filters.maxTotalMinutes));
  if (filters.sort !== "title") params.set("sort", filters.sort);
  if (filters.page > 1) params.set("page", String(filters.page));

  const query = params.toString();
  return query ? `?${query}` : "";
}

/** True when anything other than the sort order or page narrows the list. */
export function hasActiveFilters(filters: BrowseFilters) {
  return Boolean(filters.search || filters.categoryId || filters.maxTotalMinutes);
}

/**
 * The page numbers to show in the pager, with "gap" where pages are skipped:
 * always the first and last page, and the pages next to the current one.
 * Example: page 6 of 12 → [1, "gap", 5, 6, 7, "gap", 12].
 */
export function pageNumbers(current: number, total: number): (number | "gap")[] {
  const pages = new Set([1, total, current - 1, current, current + 1].filter((page) => page >= 1 && page <= total));

  // Show a page instead of a gap when the gap would hide just that one page.
  if (pages.has(3) && total >= 3) pages.add(2);
  if (pages.has(total - 2) && total >= 3) pages.add(total - 1);

  const sorted = Array.from(pages).sort((a, b) => a - b);
  const result: (number | "gap")[] = [];

  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) {
      result.push("gap");
    }
    result.push(page);
  });

  return result;
}
