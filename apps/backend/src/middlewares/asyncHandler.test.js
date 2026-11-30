import assert from "node:assert/strict";
import test from "node:test";
import { asyncHandler } from "./asyncHandler.js";

test("forwards an asynchronous database rejection to Express exactly once", async () => {
  const databaseError = new Error("Mock PostgreSQL disconnected");
  const mockDatabase = {
    async findMany() {
      throw databaseError;
    }
  };
  const forwarded = [];
  const handler = asyncHandler(async () => mockDatabase.findMany());

  await handler({}, {}, (error) => forwarded.push(error));
  assert.deepEqual(forwarded, [databaseError]);
});

test("leaves a successful route response unchanged", async () => {
  const result = [{ id: "existing-vehicle" }];
  const handler = asyncHandler(async (request, response) => response.json(await Promise.resolve(result)));
  const response = { json: (value) => value };

  assert.equal(await handler({}, response, assert.fail), result);
});
