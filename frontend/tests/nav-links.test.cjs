/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadSource } = require("./helpers/load-ts.cjs");

const { isActiveLink, browseLinks, adminLinks } = loadSource("components/navigation/navLinks.ts");
const find = (links, href) => links.find((link) => link.href === href);
const home = find(browseLinks, "/");
const recipes = find(browseLinks, "/recipes");
const dashboard = find(adminLinks, "/admin");
const proposals = find(adminLinks, "/admin/agent-actions");

test("Home is current only on the home page", () => {
  assert.equal(isActiveLink(home, "/"), true);
  assert.equal(isActiveLink(home, "/recipes"), false);
});

test("Recipes stays current on a recipe's own page", () => {
  assert.equal(isActiveLink(recipes, "/recipes"), true);
  assert.equal(isActiveLink(recipes, "/recipes/12"), true);
  assert.equal(isActiveLink(recipes, "/recipes-old"), false);
});

test("admin screens mark the dashboard, agent proposals mark only themselves", () => {
  assert.equal(isActiveLink(dashboard, "/admin/units"), true);
  assert.equal(isActiveLink(dashboard, "/admin/agent-actions"), false);
  assert.equal(isActiveLink(proposals, "/admin/agent-actions"), true);
});
