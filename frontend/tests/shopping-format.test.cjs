/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadSource } = require("./helpers/load-ts.cjs");

const { getItemName, formatItemAmount, findMatchingIngredient, visibleItems } = loadSource("features/shopping/format.ts");
const item = (overrides) => ({
  id: 1, ingredientId: null, ingredientName: null, customName: null, itemName: null, ingredientCategoryId: null,
  ingredientCategoryName: null, quantity: null, unitId: null, unitName: null, unitShortName: null, isChecked: false,
  isGenerated: false, ...overrides
});

test("item names fall back from itemName to ingredient to custom name", () => {
  assert.equal(getItemName(item({ itemName: "Milk", ingredientName: "x" })), "Milk");
  assert.equal(getItemName(item({ ingredientName: "Flour" })), "Flour");
  assert.equal(getItemName(item({ customName: "Candles" })), "Candles");
  assert.equal(getItemName(item({})), "Item");
});

test("amounts show quantity and the short unit name", () => {
  assert.equal(formatItemAmount(item({ quantity: 2, unitShortName: "dl", unitName: "Deciliter" })), "2 dl");
  assert.equal(formatItemAmount(item({ quantity: 3 })), "3 ");
  assert.equal(formatItemAmount(item({ unitName: "Piece" })), "Piece");
  assert.equal(formatItemAmount(item({})), "");
});

test("typed names match ingredients regardless of case and spaces", () => {
  const ingredients = [{ id: 7, name: "Olive oil" }];
  assert.equal(findMatchingIngredient(ingredients, "  olive OIL ").id, 7);
  assert.equal(findMatchingIngredient(ingredients, "olive"), undefined);
});

test("completed items are hidden only when asked", () => {
  const items = [item({ id: 1, isChecked: true }), item({ id: 2 })];
  assert.equal(visibleItems(items, false).length, 2);
  assert.deepEqual(visibleItems(items, true).map((shown) => shown.id), [2]);
});
