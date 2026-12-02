import { z } from "zod";

const invalidAmountMessage = "Số tiền phải là số hợp lệ từ 0 đồng trở lên.";

export const tripPaymentAmountSchema = z.preprocess(
  (value) => {
    if (typeof value === "string") return value.trim() === "" ? undefined : Number(value);
    return value === null ? undefined : value;
  },
  z.number({ error: invalidAmountMessage })
    .nonnegative({ error: invalidAmountMessage })
    .optional()
);

export function requirePositivePaidAmount(payment, context) {
  if (payment.paymentStatus === "paid" && !(payment.amount > 0)) {
    context.addIssue({
      code: "custom",
      path: ["amount"],
      message: "Nhập số tiền lớn hơn 0 đồng trước khi đánh dấu đã thu."
    });
  }
}
