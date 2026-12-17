/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadSource } = require("./helpers/load-ts.cjs");

const { readFilters, filtersToQuery, hasActiveFilters, pageNumbers, DEFAULT_FILTERS } = loadSource("features/recipes/browse-params.ts");
const read = (query) => readFilters(new URLSearchParams(query));

test("reads every filter from the address bar", () => {
  assert.deepEqual(read("q=pasta&categoryId=3&time=30&sort=quickest&page=2"), {
    search: "pasta",
    categoryId: 3,
    maxTotalMinutes: 30,
    sort: "quickest",
    page: 2
  });
});

test("broken or unknown values fall back to the defaults", () => {
  assert.deepEqual(read("categoryId=abc&time=-5&sort=cheapest&page=1.5"), DEFAULT_FILTERS);
  assert.deepEqual(read(""), DEFAULT_FILTERS);
  assert.equal(read("page=0").page, 1);
  assert.equal(read(`q=${"x".repeat(300)}`).search.length, 100);
});

test("writes only what differs from the defaults", () => {
  assert.equal(filtersToQuery(DEFAULT_FILTERS), "");
  assert.equal(filtersToQuery({ ...DEFAULT_FILTERS, search: " soup ", page: 3 }), "?q=soup&page=3");
  assert.equal(
    filtersToQuery({ search: "a b", categoryId: 2, maxTotalMinutes: 15, sort: "newest", page: 1 }),
    "?q=a+b&categoryId=2&time=15&sort=newest"
  );
});

test("reading what was written gives the same filters back", () => {
  const filters = { search: "tomato soup", categoryId: 4, maxTotalMinutes: 60, sort: "quickest", page: 5 };
  assert.deepEqual(read(filtersToQuery(filters).slice(1)), filters);
});

test("sorting and paging alone do not count as filtering", () => {
  assert.equal(hasActiveFilters({ ...DEFAULT_FILTERS, sort: "newest", page: 4 }), false);
  assert.equal(hasActiveFilters({ ...DEFAULT_FILTERS, maxTotalMinutes: 30 }), true);
});

test("the pager shows the first, last and nearby pages with gaps between", () => {
  assert.deepEqual(pageNumbers(1, 1), [1]);
  assert.deepEqual(pageNumbers(2, 4), [1, 2, 3, 4]);
  assert.deepEqual(pageNumbers(6, 12), [1, "gap", 5, 6, 7, "gap", 12]);
  assert.deepEqual(pageNumbers(1, 12), [1, 2, "gap", 12]);
  assert.deepEqual(pageNumbers(12, 12), [1, "gap", 11, 12]);
  // A gap that would hide just one page shows that page instead.
  assert.deepEqual(pageNumbers(4, 12), [1, 2, 3, 4, 5, "gap", 12]);
  assert.deepEqual(pageNumbers(9, 12), [1, "gap", 8, 9, 10, 11, 12]);
});

test("cooking times read naturally", () => {
  const { formatMinutes } = loadSource("features/recipes/format.ts");
  assert.equal(formatMinutes(45), "45 min");
  assert.equal(formatMinutes(60), "1 h");
  assert.equal(formatMinutes(80), "1 h 20 min");
  assert.equal(formatMinutes(0), "0 min");
});

test("ingredient amounts lose floating-point noise", () => {
  const { formatQuantity } = loadSource("features/recipes/format.ts");
  assert.equal(formatQuantity(3), "3");
  assert.equal(formatQuantity(1.5), "1.5");
  assert.equal(formatQuantity(1.4999999), "1.5");
  assert.equal(formatQuantity(0.3333333), "0.33");
  assert.equal(formatQuantity(133.3333), "133.3");
  assert.equal(formatQuantity(Number.NaN), "");
});

test("servings from a shared link must be a whole number from 1 to 50", () => {
  const { servingsFromQuery } = loadSource("features/recipes/format.ts");
  assert.equal(servingsFromQuery("?servings=6"), 6);
  assert.equal(servingsFromQuery("?servings=0"), null);
  assert.equal(servingsFromQuery("?servings=51"), null);
  assert.equal(servingsFromQuery("?servings=2.5"), null);
  assert.equal(servingsFromQuery(""), null);
});
