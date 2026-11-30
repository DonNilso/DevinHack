import assert from "node:assert/strict";
import test from "node:test";
import { bandhanDraft } from "../lib/application-form";
import { applyPreviewTerms } from "../lib/apply-preview";
import { orderFinancingTerms } from "../lib/orders-home-financing";

const order = { id: "order-1", amount: 64000, currency: "USD" };
const exp = { legal_name: "Sundaram Knitwear", credit_limit: 9000000 };
const rec = {
  recommended_product: "packing_credit_inr",
  options: [
    {
      product: "pcfc",
      currency: "USD",
      amount: 41000,
      estimated_rate_pct: 5.6,
      speed: "Same day",
      fx_inr: 85.2,
    },
    {
      product: "packing_credit_inr",
      currency: "INR",
      amount: 2850000,
      estimated_rate_pct: 8.25,
      speed: "5–7 business days after approval",
      fx_inr: 85.2,
    },
  ],
};

test("Apply preview and the Bandhan draft request the saved INR packing credit amount shown on Home", () => {
  const home = orderFinancingTerms(order, rec);
  assert.equal(`${home.currency} ${home.amount}`, "INR 2850000");

  assert.equal(
    bandhanDraft(order, exp, rec)?.values.currency_and_amount,
    "INR 2850000",
  );
  assert.deepEqual(applyPreviewTerms(order, exp, rec), {
    borrowLabel: "INR 2,850,000",
    rateLine:
      "INR packing credit at 8.25% from Bandhan · 5–7 business days after approval",
    limitDetail: "INR 2,850,000 ≈ ₹28.5L of your ₹90L",
    optionDetail: "INR packing credit at 8.25%",
    amountField: "INR 2,850,000 (INR packing credit against USD 64,000)",
  });
});

test("Apply preview and the Bandhan draft request the saved PCFC amount shown on Home", () => {
  const pcfc = { ...rec, recommended_product: "pcfc" };
  assert.equal(
    bandhanDraft(order, exp, pcfc)?.values.currency_and_amount,
    "USD 41000",
  );
  assert.deepEqual(applyPreviewTerms(order, exp, pcfc), {
    borrowLabel: "USD 41,000",
    rateLine: "PCFC at 5.6% from Bandhan · Same day",
    limitDetail: "USD 41,000 ≈ ₹34.9L of your ₹90L",
    optionDetail: "PCFC at 5.6%",
    amountField: "USD 41,000 (PCFC against USD 64,000)",
  });
});

test("Apply shows the amount Bandhan received once the application is sent", () => {
  const sent = { status: "sent", currency: "INR", amount: 4089600 };
  const terms = applyPreviewTerms(order, exp, rec, sent);
  assert.equal(terms.borrowLabel, "INR 4,089,600");
  assert.equal(terms.limitDetail, "INR 4,089,600 ≈ ₹40.9L of your ₹90L");
});
