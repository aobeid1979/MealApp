/* eslint-disable @typescript-eslint/no-require-imports */
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { loadSource } = require("./helpers/load-ts.cjs");

const storage = () => {
  const values = new Map();
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, String(v)), removeItem: (k) => values.delete(k) };
};
const token = `header.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url")}.signature`;

global.window = new EventTarget();
global.sessionStorage = storage();
global.localStorage = storage();
process.env.NEXT_PUBLIC_API_URL = "http://localhost:5280/";

const { apiRequest, ApiError } = loadSource("lib/api/client.ts");
const auth = loadSource("lib/auth.ts");
const reply = (status, body) => async () => new Response(body === undefined ? "" : JSON.stringify(body), { status });

beforeEach(() => {
  global.sessionStorage = storage();
  global.localStorage = storage();
});

test("returns the result and sends JSON with the token", async (t) => {
  auth.saveAuthSession({ token, email: "a@example.com", name: "A", role: "User" });
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "http://localhost:5280/api/unit");
    assert.equal(init.method, "POST");
    assert.equal(init.headers.Authorization, `Bearer ${token}`);
    assert.equal(init.headers["Content-Type"], "application/json");
    assert.deepEqual(JSON.parse(init.body), { name: "Gram" });
    return new Response(JSON.stringify({ isSuccess: true, result: { id: 1 }, errorMessages: [], statusCode: 200 }));
  });
  assert.deepEqual(await apiRequest("/api/unit", { method: "POST", body: { name: "Gram" } }), { id: 1 });
});

test("turns server error messages into an ApiError with status and result", async (t) => {
  t.mock.method(globalThis, "fetch", reply(409, { isSuccess: false, result: { recipeCount: 2 }, errorMessages: ["In use."], statusCode: 409 }));
  await assert.rejects(apiRequest("/api/category/1", { method: "DELETE" }), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 409);
    assert.equal(error.message, "In use.");
    assert.deepEqual(error.result, { recipeCount: 2 });
    return true;
  });
});

test("uses the fallback text when the server sends no message", async (t) => {
  t.mock.method(globalThis, "fetch", reply(500));
  await assert.rejects(apiRequest("/api/x", { fallbackError: "Units could not be loaded." }), /Units could not be loaded\./);
});

test("a 401 for a signed-in user clears the session", async (t) => {
  auth.saveAuthSession({ token, email: "a@example.com", name: "A", role: "User" });
  t.mock.method(globalThis, "fetch", reply(401, { isSuccess: false, errorMessages: ["Unauthorized."] }));
  await assert.rejects(apiRequest("/api/mealplan/my"), (error) => error.status === 401);
  assert.equal(auth.getValidToken(), null);
});

test("required auth fails before calling the server when signed out", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", reply(200, { isSuccess: true, result: 1 }));
  await assert.rejects(apiRequest("/api/x", { auth: "required" }), (error) => error.status === 401);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("network failures and invalid responses get friendly messages", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new TypeError("fetch failed"); });
  await assert.rejects(apiRequest("/api/x"), /Unable to connect to the server/);
  t.mock.restoreAll();
  t.mock.method(globalThis, "fetch", async () => new Response("<html>", { status: 200 }));
  await assert.rejects(apiRequest("/api/x"), /invalid response/);
});

test("sends FormData without a JSON content type", async (t) => {
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    assert.ok(init.body instanceof FormData);
    assert.equal(init.headers["Content-Type"], undefined);
    return new Response(JSON.stringify({ isSuccess: true, result: null }));
  });
  const form = new FormData();
  form.append("title", "Help");
  assert.equal(await apiRequest("/api/support", { method: "POST", body: form }), null);
});

test("reads the messages for each field from a validation error", async (t) => {
  t.mock.method(globalThis, "fetch", reply(400, {
    isSuccess: false,
    errorMessages: ["First name is required.", "The Email field is not a valid e-mail address."],
    validationErrors: { firstName: ["First name is required."], email: ["The Email field is not a valid e-mail address.", "Second."], bad: "not a list" },
    statusCode: 400
  }));
  await assert.rejects(apiRequest("/api/auth/register", { method: "POST", body: {} }), (error) => {
    assert.ok(error instanceof ApiError);
    assert.deepEqual({ ...error.fieldErrors }, {
      firstName: "First name is required.",
      email: "The Email field is not a valid e-mail address."
    });
    return true;
  });
});

test("has no field messages when the server sends none", async (t) => {
  t.mock.method(globalThis, "fetch", reply(409, { isSuccess: false, errorMessages: ["In use."], statusCode: 409 }));
  await assert.rejects(apiRequest("/api/unit/1", { method: "DELETE" }), (error) => {
    assert.deepEqual({ ...error.fieldErrors }, {});
    return true;
  });
});
