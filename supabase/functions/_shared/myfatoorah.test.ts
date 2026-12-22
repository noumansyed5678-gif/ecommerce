// Run with: npm run test:payments
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { isPaymentId, isSigned, readDetails, textToSign } from "./myfatoorah.ts";

const SECRET = "not-a-real-key";
const sign = (text: string, key = SECRET) =>
  createHmac("sha256", key).update(text, "utf8").digest("base64");

// The example from MyFatoorah's webhook documentation.
const payment = {
  Event: { Code: 1 },
  Data: {
    Invoice: { Id: "6409988", Status: "PAID", ExternalIdentifier: "asdqwd-f13sdf-fasjkz" as string | null },
    Transaction: { Status: "SUCCESS", PaymentId: "07076409988323998875" },
  },
};
const SIGNED =
  "Invoice.Id=6409988,Invoice.Status=PAID,Transaction.Status=SUCCESS," +
  "Transaction.PaymentId=07076409988323998875,Invoice.ExternalIdentifier=asdqwd-f13sdf-fasjkz";

test("builds the documented text for payments", () => {
  assert.equal(textToSign(payment), SIGNED);
});

test("leaves empty values blank", () => {
  const e = structuredClone(payment);
  e.Data.Invoice.ExternalIdentifier = null;
  assert.match(textToSign(e)!, /Invoice\.ExternalIdentifier=$/);
});

test("builds the text for refunds, and none for other events", () => {
  const refund = {
    Event: { Code: 2 },
    Data: {
      Refund: { Id: "111147", Status: "REFUNDED" },
      Amount: { ValueInBaseCurrency: "30" },
      ReferencedInvoice: { Id: "5620277" },
    },
  };
  assert.equal(
    textToSign(refund),
    "Refund.Id=111147,Refund.Status=REFUNDED,Amount.ValueInBaseCurrency=30,ReferencedInvoice.Id=5620277",
  );
  assert.equal(textToSign({ Event: { Code: 3 } }), null);
});

test("accepts only our signature, on unchanged text", async () => {
  assert.equal(await isSigned(SIGNED, sign(SIGNED), SECRET), true);
  assert.equal(await isSigned(SIGNED, sign(SIGNED, "other"), SECRET), false);
  assert.equal(await isSigned(SIGNED.replace("PAID", "PENDING"), sign(SIGNED), SECRET), false);
  assert.equal(await isSigned(SIGNED, null, SECRET), false);
  assert.equal(await isSigned(SIGNED, "%%%", SECRET), false);
});

test("the invoice decides the result", () => {
  const read = (invoice: string, attempt?: string) =>
    readDetails({
      Invoice: { Id: 7323767, Status: invoice },
      Transaction: attempt ? { Status: attempt } : null,
      Amount: { BaseCurrency: "KWD", ValueInBaseCurrency: "1.500" },
    });
  assert.deepEqual(read("PAID", "SUCCESS"), {
    invoiceId: "7323767",
    result: "paid",
    providerStatus: "PAID/SUCCESS",
    amount: 1.5,
    currency: "KWD",
  });
  assert.equal(read("PENDING", "FAILED").result, "failed");
  assert.equal(read("PENDING", "INPROGRESS").result, "pending");
  assert.equal(read("PENDING", "AUTHORIZE").result, "pending");
  assert.equal(read("CANCELED").result, "failed");
  // A failed try on an invoice that was paid by another try.
  assert.equal(read("PAID", "FAILED").result, "paid");
});

test("only accepts plain payment ids", () => {
  assert.equal(isPaymentId("07076409988323998875"), true);
  assert.equal(isPaymentId("../refunds"), false);
  assert.equal(isPaymentId(null), false);
});
