export const products = [
  "packing_credit_inr",
  "pcfc",
  "treds",
  "ecgc_backed_advance",
] as const;
export type Risk = "low" | "medium" | "high";
export function riskFloor(
  input: {
    kyc: string;
    expires: string | null;
    sanctions: string;
    partyResults: string[];
    confidence: number;
    discrepancies: string[];
    requestedInr: number;
    remainingInr: number;
    newParties: string[];
    modelRisk: Risk;
    modelFlags: string[];
  },
  today = Date.now(),
) {
  const flags = new Set(input.modelFlags);
  let high = input.modelRisk === "high";
  if (
    !["verified", "approved"].includes(input.kyc) ||
    !input.expires ||
    !(Date.parse(input.expires) > today)
  )
    flags.add("KYC is not current and verified.");
  if (
    input.sanctions !== "clear" ||
    input.partyResults.some((r) => r !== "clear")
  ) {
    flags.add("Sanctions screening is not clear.");
    high = true;
  }
  if (input.confidence < 0.8) flags.add("Extraction confidence below 0.80.");
  input.discrepancies.forEach((x) => flags.add(x));
  if (input.requestedInr > input.remainingInr) {
    flags.add("Requested advance exceeds remaining INR credit limit.");
    high = true;
  }
  input.newParties.forEach((x) => flags.add(`New counterparty: ${x}`));
  return {
    risk_level: high
      ? "high"
      : flags.size || input.modelRisk === "medium"
        ? "medium"
        : "low",
    risk_flags: [...flags],
  };
}
