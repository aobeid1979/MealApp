/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadSource } = require("./helpers/load-ts.cjs");

const { rules, validate, splitSubmitError } = loadSource("lib/validation.ts");
const { ApiError } = loadSource("lib/api/client.ts");

test("required treats blank text as missing", () => {
  assert.equal(rules.required("Name is required.")("   "), "Name is required.");
  assert.equal(rules.required()("Pasta"), null);
});

test("email accepts normal addresses and leaves empty values to required", () => {
  assert.equal(rules.email()("name@example.com"), null);
  assert.equal(rules.email()(""), null);
  assert.match(rules.email()("name@example"), /valid email/);
});

test("number accepts decimals with comma or point and checks the minimum", () => {
  const atLeastOne = rules.number(1);
  assert.equal(atLeastOne("1.5"), null);
  assert.equal(atLeastOne("2,5"), null);
  assert.equal(atLeastOne(""), null);
  assert.match(atLeastOne("0"), /at least 1/);
  assert.match(atLeastOne("abc"), /at least 1/);
});

test("matches compares with the other field's current value", () => {
  let password = "Secret1!";
  const same = rules.matches(() => password, "The passwords do not match.");
  assert.equal(same("Secret1!"), null);
  password = "Changed";
  assert.equal(same("Secret1!"), "The passwords do not match.");
});

test("validate keeps the first failing message for each field", () => {
  const errors = validate(
    { name: "", email: "bad", note: "" },
    {
      name: [rules.required("Name is required."), rules.minLength(3)],
      email: [rules.required(), rules.email("Bad email.")]
    }
  );
  assert.deepEqual(errors, { name: "Name is required.", email: "Bad email." });
});

test("splitSubmitError puts known fields under the field and the rest on the form", () => {
  const error = new ApiError("Email is taken. Try later.", 400, ["Email is taken.", "Try later."], null, {
    email: "Email is taken.",
    secret: "Not shown in this form."
  });
  const result = splitSubmitError(error, ["email", "password"], "Failed.");
  assert.deepEqual(result.fieldErrors, { email: "Email is taken." });
  assert.equal(result.formError, "Try later.");
});

test("splitSubmitError leaves the form message empty when every message is under a field", () => {
  const error = new ApiError("Email is taken.", 400, ["Email is taken."], null, { email: "Email is taken." });
  assert.equal(splitSubmitError(error, ["email"], "Failed.").formError, null);
});

test("splitSubmitError uses the error text for other errors", () => {
  assert.deepEqual(splitSubmitError(new Error("Offline."), ["email"], "Failed."), { fieldErrors: {}, formError: "Offline." });
  assert.deepEqual(splitSubmitError("strange", ["email"], "Failed."), { fieldErrors: {}, formError: "Failed." });
});
