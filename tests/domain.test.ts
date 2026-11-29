import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";
import { fillBandhan } from "../lib/pdf";
import { bandhanDraft, bandhanFilename } from "../lib/application-form";
import { identityChecks, renewedKyc } from "../lib/identity";
import { discrepancies, lcSchema } from "../lib/lc";
import { riskFloor } from "../lib/risk";
import { advanceTo, cashWindow, daysInStatus } from "../lib/tracker";
import { stableId } from "../lib/ids";
import sample from "../fixtures/mt700.json";
const date = new Date("2026-11-29T12:00:00Z"),
  name = sample["59_beneficiary"].name,
  profile = { legal_name: name, iec_code: "AAKCS4821R" };
const lc = lcSchema.parse({
  lc_number: sample["20_documentary_credit_number"],
  buyer_name: sample["50_applicant"].name,
  buyer_address: sample["50_applicant"].address,
  beneficiary_name: name,
  beneficiary_address: sample["59_beneficiary"].address,
  issuing_bank: sample["51a_applicant_bank"],
  advising_bank: sample["57a_advise_through"],
  ...sample["32B_currency_amount"],
  expiry_date: sample["31D_expiry"].date,
  shipment_date: sample["44C_latest_date_of_shipment"],
  iec_in_47a: profile.iec_code,
  invoice_number: sample["45A_goods"].proforma_invoice.number,
  invoice_date: sample["45A_goods"].proforma_invoice.date,
  incoterms: sample["45A_goods"].incoterms,
  goods: sample["45A_goods"].description,
  hs_code: sample["45A_goods"].hs_code,
  port_loading: sample["44E_port_of_loading"],
  port_discharge: sample["44F_port_of_discharge"],
  origin: "INDIA",
  documents_required: sample["46A_documents_required"],
  extra_mt700: [],
  confidence: 0.98,
  discrepancies: [],
});
test("specimen is clean; misspelling, IEC and short expiry are independent flags", () => {
  assert.deepEqual(discrepancies(lc, profile, +date), []);
  assert.equal(
    discrepancies(
      {
        ...lc,
        beneficiary_name: name.replace("SUNDARAM", "SUNDARAN"),
        iec_in_47a: "OTHER",
        expiry_date: "2026-12-01",
      },
      profile,
      +date,
    ).length,
    3,
  );
});
const clean = {
  kyc: "verified",
  expires: "2027-03-01",
  sanctions: "clear",
  partyResults: ["clear", "clear", "clear"],
  confidence: 0.98,
  discrepancies: [],
  requestedInr: 4300000,
  remainingInr: 6000000,
  newParties: [],
  modelRisk: "low" as const,
  modelFlags: [],
};
test("clean and known counterparties remain low risk", () =>
  assert.equal(riskFloor(clean, +date).risk_level, "low"));
test("the model cannot override a mandatory risk floor", () => {
  for (const patch of [
    { confidence: 0.79 },
    { newParties: ["buyer"] },
    { discrepancies: ["beneficiary"] },
    { expires: null },
  ])
    assert.equal(riskFloor({ ...clean, ...patch }, +date).risk_level, "medium");
  for (const patch of [
    { sanctions: "not_run" },
    { partyResults: ["potential_match"] },
    { remainingInr: 10 },
  ])
    assert.equal(riskFloor({ ...clean, ...patch }, +date).risk_level, "high");
});
test("KYC renewal needs an independent complete identity", () => {
  const p = {
    ...profile,
    address: "7 Market Road",
    pan: "PAN",
    gstin: "GSTIN",
    udyam_number: "UDYAM",
  };
  assert.deepEqual(renewedKyc(p, [{}], date), {});
  assert.deepEqual(
    renewedKyc(
      p,
      [{ identity: { ...p, legal_name: "Different business" } }],
      date,
    ),
    {},
  );
  assert.equal(
    renewedKyc(p, [{ identity: p }], date).kyc_expires_at,
    "2027-11-29T12:00:00.000Z",
  );
  assert.equal(
    identityChecks(p, { ...p, address: "Different address" }).address,
    "mismatch",
  );
});
test("status duration ignores same-status notes", () => {
  assert.equal(
    daysInStatus(
      { id: "o", status: "quoted", created_at: "2026-11-01" },
      [
        {
          order_id: "o",
          from_status: "quoted",
          to_status: "quoted",
          created_at: "2026-11-29",
        },
        {
          order_id: "o",
          from_status: "applied",
          to_status: "quoted",
          created_at: "2026-11-25",
        },
      ],
      +date,
    ),
    4,
  );
});
test("cash calendar uses accepted tenor and excludes out-of-window dates", () => {
  const o = {
    id: "o",
    status: "shipped",
    currency: "USD",
    amount: 100,
    expected_payment_date: "2027-05-01",
  };
  const result = cashWindow(
    [o],
    [{ id: "a", order_id: "o", amount: 75, currency: "USD" }],
    [{ application_id: "a", status: "accepted", tenor_days: 30, amount: 75 }],
    [
      {
        order_id: "o",
        from_status: "quoted",
        to_status: "disbursed",
        created_at: "2026-11-29T11:00:00Z",
      },
    ],
    date,
  );
  assert.deepEqual(
    result.map((v) => [v.kind, v.amount, v.date]),
    [
      ["Draw", 75, "2026-11-29"],
      ["Repayment due", 75, "2026-12-29"],
    ],
  );
});
test("manual demo advances have no shortcut and stop at repayment", () => {
  let s = "quoted";
  const path = [];
  while (advanceTo[s]) path.push((s = advanceTo[s]));
  assert.deepEqual(path, ["disbursed", "shipped", "discounted", "repaid"]);
});
test("retry identifiers are scoped to the provider message", () => {
  assert.equal(stableId("resend", "1"), stableId("resend", "1"));
  assert.notEqual(stableId("resend", "1"), stableId("inkbox", "1"));
});
test("both downloadable LC specimens are valid PDFs", async () => {
  for (const basename of ["clean", "beneficiary-mismatch"])
    assert.ok(
      (
        await PDFDocument.load(
          await readFile(`public/samples/${basename}-lc.pdf`),
        )
      ).getPageCount() > 0,
    );
});
test("the real two-page Bandhan template accepts specimen values without overflowing", async () => {
  const pdf = await fillBandhan(
    {
      exporter_name: name,
      exporter_address: lc.beneficiary_address,
      importer_name_address: lc.buyer_name + ", " + lc.buyer_address,
      goods_description: lc.goods,
      end_use: `Purchase of raw materials, manufacturing and packing of ${lc.goods} for export under LC ${lc.lc_number}`,
      currency_and_amount: "USD 45900",
      company_name_stamp: name,
    },
    false,
    date,
  );
  assert.equal((await PDFDocument.load(pdf)).getPageCount(), 2);
});
test("the application PDF can be drafted from an order before it is sent", async () => {
  const order = {
      id: "0b6c1c0e-0000-4000-8000-000000000001",
      currency: "USD",
      amount: 61200,
      reference: "PI/2026/014",
      buyer_name: lc.buyer_name,
    },
    exp = { legal_name: name, iec_code: "AAKCS4821R" };
  assert.equal(bandhanDraft(order, exp, null), null);
  assert.equal(
    bandhanDraft(order, exp, { recommended_product: "post_shipment" }),
    null,
  );
  const draft = bandhanDraft(order, exp, {
    recommended_product: "pcfc",
    options: [{ product: "pcfc", amount_usd: 45900 }],
  });
  assert.equal(draft?.values.currency_and_amount, "USD 45900");
  assert.equal(
    bandhanFilename(order),
    "bandhan-packing-credit-PI/2026/014.pdf",
  );
  const intake = bandhanDraft(
    {
      id: order.id,
      currency: "USD",
      amount: 61200,
      buyer_name: lc.buyer_name,
      extracted_fields: lc,
    },
    exp,
    {
      recommended_product: "pcfc",
      options: [{ product: "pcfc", amount: 40000, currency: "USD" }],
    },
  );
  assert.equal(intake?.values.currency_and_amount, "USD 40000");
  assert.equal(
    bandhanDraft({ ...order, extracted_fields: { ...lc, hs_code: "" } }, exp, {
      recommended_product: "pcfc",
      options: [],
    })?.values.hs_code,
    "",
  );
  assert.equal(intake?.values.goods_description, lc.goods);
  assert.equal(intake?.values.port_of_loading, lc.port_loading);
  assert.equal(intake?.values.expected_shipment_date, lc.shipment_date);
  assert.equal(
    bandhanDraft({ ...order, currency: "USD" }, exp, {
      recommended_product: "packing_credit_inr",
      options: [
        {
          product: "packing_credit_inr",
          amount: 1000,
          currency: "USD",
          fx_inr: 80,
        },
      ],
    })?.values.currency_and_amount,
    "INR 80000",
  );
  const pdf = await fillBandhan(draft!.values, true, date);
  assert.equal((await PDFDocument.load(pdf)).getPageCount(), 2);
});
