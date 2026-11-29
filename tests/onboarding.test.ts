import assert from "node:assert/strict";
import test from "node:test";
import {
  clampStep,
  formatOwners,
  identityWarnings,
  ownershipTotal,
  parseOwners,
  parseSourceNotice,
  summaryRows,
} from "../lib/onboarding";
import { lookupCompanyByGstin, SUNDARAM_GSTIN } from "../lib/lookup";

test("onboarding step numbers stay within the five-step journey", () => {
  assert.deepEqual(
    [undefined, "x", "-2", "0", "2", "4", "9"].map(clampStep),
    [0, 0, 0, 0, 2, 4, 4],
  );
});
test("identifier format hints are advisory and catch a GSTIN for another PAN", () => {
  const ok = {
    pan: "AAKCS4821R",
    gstin: "33AAKCS4821R1Z5",
    iec_code: "aakcs4821r",
    udyam_number: "UDYAM-TN-31-0047815",
  };
  assert.deepEqual(identityWarnings(ok), {});
  assert.match(identityWarnings({ ...ok, pan: "123" }).pan!, /usual format/);
  assert.match(
    identityWarnings({ ...ok, gstin: "33AAACB1234C1Z5" }).gstin!,
    /do not match/,
  );
});
test("beneficial owners round-trip through the existing free-text field", () => {
  const owners = parseOwners("R. Sundaram (60%); Priya Sundaram (40%)");
  assert.deepEqual(owners, [
    { name: "R. Sundaram", share: "60" },
    { name: "Priya Sundaram", share: "40" },
  ]);
  assert.equal(ownershipTotal(owners), 100);
  assert.equal(formatOwners(owners), "R. Sundaram (60%); Priya Sundaram (40%)");
  assert.deepEqual(parseOwners("Family trust\n"), [
    { name: "Family trust", share: "" },
  ]);
  assert.equal(formatOwners([{ name: " ", share: "10" }]), "");
});
test("source summaries are read from the connect notice, never invented", () => {
  const parsed = parseSourceNotice(
    'Seeded Finvu summary loaded: {"months":12,"avg_inflow_inr":4200000,"nested":{"a":1}}',
  );
  assert.equal(parsed?.provider, "Finvu");
  assert.deepEqual(summaryRows(parsed!.summary), [
    ["months", "12"],
    ["avg inflow", "₹42,00,000"],
  ]);
  assert.equal(parseSourceNotice("Connected"), null);
  assert.equal(parseSourceNotice(undefined), null);
});
test("owner shares without a leading zero round-trip", () => {
  const owners = [{ name: "Asha", share: ".5" }];
  assert.deepEqual(parseOwners(formatOwners(owners)), owners);
});
test("ownership totals ignore floating-point drift", () => {
  assert.equal(
    ownershipTotal(
      ["25.1", "39.2", "35.7"].map((share) => ({ name: "x", share })),
    ),
    100,
  );
});
test("ownership totals still flag shares just over 100%", () => {
  assert.ok(
    ownershipTotal(
      ["50", "50.0000002"].map((share) => ({ name: "x", share })),
    ) > 100,
  );
});
test("GSTIN lookup pre-fills Sundaram details, provenance tags, and MCA people", () => {
  const hit = lookupCompanyByGstin(SUNDARAM_GSTIN.toLowerCase());
  assert.equal(hit.ok, true);
  if (hit.ok) {
    assert.equal(hit.matchedRegistry, true);
    assert.equal(hit.fields.pan, "AAKCS4821R");
    assert.equal(hit.sources.legal_name, "GSTN");
    assert.equal(hit.sources.iec_code, "DGFT");
    assert.equal(hit.sources.udyam_number, "UDYAM");
    assert.equal(hit.people.length, 2);
  }
  const derived = lookupCompanyByGstin("27AAACB1234C1Z5");
  assert.equal(derived.ok, true);
  if (derived.ok) {
    assert.equal(derived.matchedRegistry, false);
    assert.equal(derived.fields.pan, "AAACB1234C");
    assert.equal(derived.fields.iec_code, "AAACB1234C");
  }
  const bad = lookupCompanyByGstin("not-a-gstin");
  assert.equal(bad.ok, false);
});
