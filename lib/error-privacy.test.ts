import assert from "node:assert/strict";
import { test } from "node:test";
import { DrizzleQueryError } from "drizzle-orm";
import type { ErrorEvent } from "@sentry/nextjs";
import { hideQueryValues, hideSpanValues, withoutLogLines } from "./error-privacy";

const event = (...texts: string[]) => ({ message: texts[0], exception: { values: texts.map((value) => ({ type: "Error", value })) } }) as unknown as ErrorEvent;

test("the values of a failed database query never reach Sentry", () => {
  const { message } = new DrizzleQueryError('select "id" from "session" where "token" = $1 and "email" = $2', ["secret-token", "someone@example.test\nsecond line"]);
  assert.match(message, /secret-token/); // if drizzle changes its wording, this test should tell us
  const sent = JSON.stringify(hideQueryValues(event(message, "read ECONNRESET")));
  assert.doesNotMatch(sent, /secret-token|someone@|second line/);
  assert.match(sent, /Failed query: select/);
  assert.match(sent, /ECONNRESET/);
  const span = hideSpanValues({ attributes: { "sentry.status.message": message, rows: 1 } });
  assert.doesNotMatch(JSON.stringify(span), /secret-token|someone@/);
  assert.equal(span.attributes.rows, 1);
});

test("other errors stay as they are, and log lines aren't sent", () => {
  assert.equal(hideQueryValues(event("Razorpay GET /invoices failed: 500")).message, "Razorpay GET /invoices failed: 500");
  assert.equal(withoutLogLines({ category: "console", message: "to=someone@example.test" }), null);
  assert.deepEqual(withoutLogLines({ category: "http" }), { category: "http" });
});
