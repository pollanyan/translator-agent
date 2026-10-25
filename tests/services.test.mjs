import test from "node:test";
import assert from "node:assert/strict";

test("a request carries at most the texts of the batch size", async () => {
  const { splitIntoRequests, BATCHES } = await import("../src/background/services.js");
  const texts = Array.from({ length: 45 }, (_, index) => "t" + index);
  const groups = splitIntoRequests(texts, "bing");
  assert.equal(BATCHES.bing, 20);
  assert.deepEqual(groups.map((group) => group.length), [20, 20, 5]);
});

test("a request carries at most 1800 characters", async () => {
  const { splitIntoRequests } = await import("../src/background/services.js");
  const texts = Array.from({ length: 10 }, () => "x".repeat(300));
  const groups = splitIntoRequests(texts, "bing");
  for (const group of groups) {
    assert.ok(group.join("").length <= 1800, "the request is too long");
  }
  assert.ok(groups.length > 1);
});

test("the rate limiter of a service follows the original", async () => {
  const { RateLimiter, LIMITS } = await import("../src/background/services.js");
  assert.deepEqual(LIMITS.bing, { limit: 20, interval: 1250 });
  assert.deepEqual(LIMITS.google, { limit: 20, interval: 1250 });
  const limiter = new RateLimiter(0.3, 1050);
  assert.equal(limiter.limit, 1);
  assert.equal(limiter.interval, 3333);
});
