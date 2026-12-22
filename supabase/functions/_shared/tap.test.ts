// Run with: npm run test:payments
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { formatAmount, isChargeId, isFromTap, stringToSign } from "./tap.ts";

const SECRET = "not-a-real-key";
const charge = {
  id: "chg_TS02A5720231437x2KU0203123",
  status: "CAPTURED",
  amount: 1.5,
  currency: "KWD",
  transaction: { created: "1798000000000" },
  reference: { gateway: "123", payment: "456" },
};
// Written out in full, in the order Tap documents.
const SIGNED =
  "x_idchg_TS02A5720231437x2KU0203123x_amount1.500x_currencyKWD" +
  "x_gateway_reference123x_payment_reference456x_statusCAPTUREDx_created1798000000000";
const sign = (text: string, key = SECRET) =>
  createHmac("sha256", key).update(text).digest("hex");

test("builds the text Tap signs", () => {
  assert.equal(stringToSign(charge), SIGNED);
});

test("uses the currency's decimals", () => {
  assert.equal(formatAmount(1, "KWD"), "1.000");
  assert.equal(formatAmount(1.5, "SAR"), "1.50");
});

test("accepts a message signed with our key", async () => {
  assert.equal(await isFromTap(charge, sign(SIGNED), SECRET), true);
});

test("refuses missing, malformed and wrongly signed messages", async () => {
  assert.equal(await isFromTap(charge, null, SECRET), false);
  assert.equal(await isFromTap(charge, "abc", SECRET), false);
  assert.equal(await isFromTap(charge, sign(SIGNED, "other"), SECRET), false);
});

test("refuses a message changed after signing", async () => {
  const h = sign(SIGNED);
  assert.equal(await isFromTap({ ...charge, amount: 0.1 }, h, SECRET), false);
  assert.equal(await isFromTap({ ...charge, status: "FAILED" }, h, SECRET), false);
});

test("only accepts charge ids", () => {
  assert.equal(isChargeId(charge.id), true);
  assert.equal(isChargeId("chg_../refunds"), false);
  assert.equal(isChargeId("re_12345678"), false);
  assert.equal(isChargeId(null), false);
});
