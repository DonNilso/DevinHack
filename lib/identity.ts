export const normalize = (s: unknown) =>
  String(s ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
export const identityFields = {
  legal_name: "Registered legal name",
  address: "Registered address",
  pan: "PAN",
  gstin: "GSTIN",
  iec_code: "IEC",
  udyam_number: "Udyam number",
};
export function renewedKyc(
  profile: Record<string, unknown>,
  summaries: unknown[],
  now = new Date(),
) {
  // A verified source must independently contain the submitted identity.
  const verified = summaries.some((raw) => {
    if (!raw || typeof raw !== "object") return false;
    const s = raw as Record<string, unknown>,
      ref = (s.identity ?? s) as Record<string, unknown>;
    return (
      ref &&
      [
        "legal_name",
        "address",
        "pan",
        "gstin",
        "iec_code",
        "udyam_number",
      ].every(
        (key) =>
          !!normalize(profile[key]) &&
          normalize(ref[key]) === normalize(profile[key]),
      )
    );
  });
  if (!verified) return {};
  const expires = new Date(now);
  expires.setUTCFullYear(now.getUTCFullYear() + 1);
  return { kyc_status: "verified", kyc_expires_at: expires.toISOString() };
}
export function identityChecks(
  reference: Record<string, unknown>,
  entered: Record<string, string>,
) {
  return Object.fromEntries(
    Object.keys(identityFields).map((k) => [
      k,
      !normalize(reference[k])
        ? "no reference"
        : normalize(reference[k]) === normalize(entered[k])
          ? "matched"
          : "mismatch",
    ]),
  );
}
