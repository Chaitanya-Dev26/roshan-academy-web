import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cleanPath, pageAt, partAt } from "./places";
import { emailText, emailTrouble, failureReason, googleTrouble, payMethodTrouble, problemKinds, razorpayAnswer, wordsFor } from "./problem-texts";

describe("problem texts", () => {
  it("every problem has complete sentences, with and without details", () => {
    for (const kind of problemKinds)
      for (const d of [{}, { plan: "Starter · Monthly", paise: 99900, method: "UPI", reason: "Because.", answer: "didn't answer", what: "UPI", count: 3, until: "3 Jan 2027" }, { what: "Candles", page: "Billing page", by: "admin" as const }, { page: "homepage", by: "visitor" as const }]) {
        const w = wordsFor(kind, d);
        for (const text of [w.title, w.happened, w.todo]) assert.match(text, /^\S.*[.”]$/, `${kind}: ${text}`);
        assert.doesNotMatch(JSON.stringify(w), /undefined|null|NaN|\[object/, kind);
        assert.ok(w.title.length < 160, kind);
      }
  });
  it("the admin shows the name, the email to us doesn't", () => {
    assert.match(wordsFor("paid-no-answer", {}, "Asha Rao").title, /^Asha Rao paid/);
    const text = emailText("paid-no-answer", {}, { userId: "u1", technical: "GET /x", site: "https://a.test" });
    assert.match(text, /^A student paid[\s\S]*Who: https:\/\/a\.test\/admin\/students\/u1[\s\S]*For the developer: GET \/x$/);
  });
  it("reasons and answers from Razorpay", () => {
    assert.deepEqual(failureReason({ error_reason: "payment_cancelled" }), { reason: "They stopped it themselves.", own: true });
    assert.equal(failureReason({ error_reason: "brand_new", error_description: "Something odd" }).reason, "Razorpay says: “Something odd”");
    assert.equal(failureReason({}).reason, "Razorpay didn't say why.");
    assert.deepEqual([0, 429, 500, 200, 404].map((status) => razorpayAnswer({ status })), ["didn't answer", "says there were too many requests at once", "answered with an error (500)", "sent an answer that can't be read", "refused (404)"]);
  });
  it("names of pages, from Next and from the browser", () => {
    assert.equal(cleanPath("/app/(app)/billing/page"), "/billing");
    assert.deepEqual(pageAt("/(player)/learn/[moduleSlug]/[lessonSlug]"), { name: "video page" });
    assert.deepEqual(pageAt("/admin/students/abc?x=1"), { name: "admin's page of a student", admin: true });
    assert.deepEqual(pageAt("/"), { name: "homepage" });
    assert.equal(pageAt("/YOU HAVE WON"), null);
    assert.equal(partAt("/api/search"), "The search");
    assert.equal(partAt("/nothing"), "Something in the background");
  });
  it("why an email wasn't sent", () => {
    assert.match(emailTrouble({ statusCode: 403, name: "validation_error", message: "You can only send testing emails to your own email address (x@y.z)." }).reason!, /until your domain is connected/);
    assert.doesNotMatch(JSON.stringify(emailTrouble({ statusCode: 422, message: "Invalid `to`: x@y.z" })), /x@y/);
    assert.match(emailTrouble({ statusCode: 401, name: "restricted_api_key" }).reason!, /key/);
    assert.match(emailTrouble({ statusCode: 429, name: "daily_quota_exceeded" }).reason!, /used up/);
    assert.deepEqual(emailTrouble({ statusCode: null, name: "no_answer" }), {});
  });
  it("why Google login ended", () => {
    for (const own of ["access_denied", "state_mismatch", "state_not_found", "please_restart_the_process"]) assert.equal(googleTrouble(own), null);
    assert.equal(googleTrouble("account_not_linked")?.kind, "google-one");
    assert.equal(googleTrouble("invalid_code")?.kind, "google-down");
  });
  it("ways to pay that are down", () => {
    assert.deepEqual(payMethodTrouble({ method: "card", instrument: { network: "VISA" } }), { kind: "pay-method-problems", what: "Visa cards" });
    assert.equal(payMethodTrouble({ method: "card", instrument: { network: "ALL" } })?.kind, "pay-method-down");
    assert.equal(payMethodTrouble({ method: "upi", severity: "low", instrument: { vpa_handle: "ALL" } }), null);
    assert.equal(payMethodTrouble({ method: "upi", instrument: { flow: "in_app" } }), null);
  });
});
