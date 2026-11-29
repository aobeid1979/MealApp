/* eslint-disable @typescript-eslint/no-require-imports */
// Loads a TypeScript file from src/ for node:test, resolving "@/..." imports to other src/ files.
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const srcRoot = path.resolve(__dirname, "../../src");
const cache = new Map();

function resolveSource(request) {
  const base = path.join(srcRoot, request.slice(2));
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  throw new Error(`Cannot resolve ${request}`);
}

function loadTs(filename) {
  if (cache.has(filename)) return cache.get(filename).exports;
  const loaded = new Module(filename, module);
  cache.set(filename, loaded);
  const originalRequire = loaded.require.bind(loaded);
  loaded.require = (request) => (request.startsWith("@/") ? loadTs(resolveSource(request)) : originalRequire(request));
  const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX }
  }).outputText;
  loaded._compile(output, filename);
  return loaded.exports;
}

module.exports = { loadSource: (relative) => loadTs(path.join(srcRoot, relative)) };
