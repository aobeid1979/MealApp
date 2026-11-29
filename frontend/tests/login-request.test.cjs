/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const filename = path.resolve(__dirname, "../src/lib/login-request.ts");
const loaded = new Module(filename, module);
loaded._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText, filename);
const { requestLogin } = loaded.exports;

test("passes credentials and preserves successful and rejected API responses", async (t) => {
  for (const status of [200, 401, 403]) {
    const data = { isSuccess: status === 200, errorMessages: ["Invalid email or password."] };
    t.mock.method(globalThis, "fetch", async (url, options) => {
      assert.equal(url, "http://localhost:5280/api/auth/login");
      assert.deepEqual(JSON.parse(options.body), { email: "user@example.com", password: "test-password" });
      return new Response(JSON.stringify(data), { status });
    });
    const result = await requestLogin("http://localhost:5280/", "user@example.com", "test-password");
    assert.equal(result.response.status, status);
    assert.deepEqual(result.data, data);
    t.mock.restoreAll();
  }
});

test("times out stalled connections and stalled response bodies", async (t) => {
  for (const stallBody of [false, true]) {
    t.mock.method(globalThis, "fetch", async (_url, { signal }) => {
      const stalled = new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      });
      return stallBody ? { json: () => stalled } : stalled;
    });
    await assert.rejects(requestLogin("http://localhost:5280", "user@example.com", "test-password", 10), /took too long/);
    t.mock.restoreAll();
  }
});

test("explains unreachable servers and malformed responses", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new TypeError("Failed to fetch"); });
  await assert.rejects(requestLogin("http://localhost:5280", "user@example.com", "test-password"), /Unable to connect/);
  t.mock.restoreAll();
  t.mock.method(globalThis, "fetch", async () => new Response("<html>Unavailable</html>"));
  await assert.rejects(requestLogin("http://localhost:5280", "user@example.com", "test-password"), /unexpected response/);
});
