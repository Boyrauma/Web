import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { createReadinessHandler } from "./health.routes.js";

async function probe(handler) {
  const outcome = {};
  const response = {
    setHeader(name, value) {
      outcome[name] = value;
    },
    status(code) {
      outcome.code = code;
      return this;
    },
    json(body) {
      outcome.body = body;
    }
  };

  await handler({}, response);
  return outcome;
}

test("readiness returns 200 and prevents caching when the database answers", async () => {
  const handler = createReadinessHandler(async () => [{ value: 1 }]);

  assert.deepEqual(await probe(handler), { code: 200, body: { status: "ready" }, "Cache-Control": "no-store" });
});

test("readiness returns 503 without database error details on failure", async () => {
  const handler = createReadinessHandler(async () => {
    throw new Error("database connection details");
  });

  assert.deepEqual(await probe(handler), { code: 503, body: { status: "not_ready" }, "Cache-Control": "no-store" });
});

test("readiness times out one shared pending DB query and recovers after it settles", async () => {
  let rejectFirstQuery;
  const firstQuery = new Promise((resolve, reject) => {
    rejectFirstQuery = reject;
  });
  let databaseCalls = 0;
  const handler = createReadinessHandler(() => {
    databaseCalls += 1;
    return databaseCalls === 1 ? firstQuery : Promise.resolve([{ value: 1 }]);
  }, 10);

  const firstResults = await Promise.all([probe(handler), probe(handler)]);
  assert.deepEqual(firstResults.map((result) => result.code), [503, 503]);
  assert.equal((await probe(handler)).code, 503);
  assert.equal(databaseCalls, 1);

  rejectFirstQuery(new Error("late mock DB rejection"));
  await setImmediate();
  assert.equal((await probe(handler)).code, 200);
  assert.equal(databaseCalls, 2);
});
