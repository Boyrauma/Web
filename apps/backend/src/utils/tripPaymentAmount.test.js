import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { requirePositivePaidAmount, tripPaymentAmountSchema } from "./tripPaymentAmount.js";

const schema = z.object({
  amount: tripPaymentAmountSchema,
  paymentStatus: z.string().optional()
}).superRefine(requirePositivePaidAmount);

test("unpaid payment drafts may omit the amount or contain zero", () => {
  for (const amount of [undefined, null, "", " "]) {
    assert.equal(schema.parse({ paymentStatus: "unpaid", amount }).amount, undefined);
  }
  assert.equal(schema.parse({ paymentStatus: "unpaid", amount: 0 }).amount, 0);
});

test("rejects negative and nonfinite amounts for every payment status", () => {
  for (const paymentStatus of [undefined, "unpaid", "paid"]) {
    for (const amount of [-1, "-1", NaN, Infinity, "Infinity", "invalid", false]) {
      const result = schema.safeParse({ paymentStatus, amount });
      assert.equal(result.success, false);
      assert.ok(result.error.flatten().fieldErrors.amount?.length);
    }
  }
});

test("paid payments require an explicitly positive amount", () => {
  for (const amount of [undefined, null, "", "  ", 0, "0"]) {
    const result = schema.safeParse({ paymentStatus: "paid", amount });
    assert.equal(result.success, false);
    assert.match(result.error.flatten().fieldErrors.amount[0], /lớn hơn 0 đồng/);
  }
  assert.equal(schema.parse({ paymentStatus: "paid", amount: " 2500000 " }).amount, 2500000);
});
