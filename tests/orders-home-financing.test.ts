import assert from "node:assert/strict";
import test from "node:test";
import { orderFinancingTerms } from "../lib/orders-home-financing";

const order = { amount: 64000, currency: "USD" };

test("Orders home uses the saved terms for the recommended product, not the first option", () => {
  const terms = orderFinancingTerms(order, {
    recommended_product: "packing_credit_inr",
    options: [
      {
        product: "pcfc",
        currency: "USD",
        amount: 41000,
        estimated_rate_pct: 5.6,
        speed: "Same day",
      },
      {
        product: "packing_credit_inr",
        currency: "INR",
        amount: 2850000,
        estimated_rate_pct: 8.25,
        speed: "5–7 business days after approval",
        documents: [],
        suitability: "Pre-shipment",
      },
    ],
  });

  assert.deepEqual(terms, {
    productLabel: "INR packing credit",
    currency: "INR",
    amount: 2850000,
    inrAmount: 2850000,
    rateLabel: "8.25%",
    timingLabel: "5–7 business days after approval",
    canApply: true,
  });
});

test("Orders home still reads legacy recommendation terms", () => {
  const terms = orderFinancingTerms(order, {
    recommended_product: "pcfc",
    options: [
      {
        product: "pcfc",
        currency: "USD",
        amount_usd: 45900,
        rate_range_pct: "6.1–6.8",
        time_to_funds_days: 4,
      },
    ],
  });

  assert.deepEqual(terms, {
    productLabel: "PCFC",
    currency: "USD",
    amount: 45900,
    inrAmount: 45900 * 83.4,
    rateLabel: "6.1–6.8%",
    timingLabel: "funds in 4 days",
    canApply: true,
  });
});

test("Orders home retains the existing estimates before a recommendation is saved", () => {
  assert.deepEqual(orderFinancingTerms(order, undefined), {
    productLabel: "PCFC",
    currency: "USD",
    amount: 48000,
    inrAmount: 48000 * 83.4,
    rateLabel: "6.4%",
    timingLabel: "funds in 3 days",
    canApply: true,
  });
});

test("Orders home does not offer a Bandhan application for other saved products", () => {
  for (const product of ["treds", "ecgc_backed_advance"]) {
    const terms = orderFinancingTerms(order, {
      recommended_product: product,
      options: [{ product, amount: 44000, currency: "USD" }],
    });
    assert.equal(terms.canApply, false, product);
  }
});
