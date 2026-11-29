import { identityFields, normalize } from "./identity";

export const steps = [
  { key: "welcome", name: "Welcome" },
  { key: "identity", name: "Business identity" },
  { key: "sources", name: "Financial data" },
  { key: "verification", name: "Ownership & checks" },
  { key: "passport", name: "Your passport" },
] as const;
export const lastStep = steps.length - 1;
export const clampStep = (value: unknown) =>
  Math.min(lastStep, Math.max(0, Math.trunc(Number(value)) || 0));

export type IdentityKey = keyof typeof identityFields;
export const identityHelp: Record<
  IdentityKey,
  { hint: string; example: string; format?: RegExp; wide?: boolean }
> = {
  legal_name: {
    hint: "Exactly as written on your registration certificate.",
    example: "Sundaram Knitwear Exports Private Limited",
    wide: true,
  },
  address: {
    hint: "The registered office address of the business.",
    example: "14/2 Avinashi Road, Tiruppur 641603",
    wide: true,
  },
  pan: {
    hint: "Permanent Account Number. The 10-character tax ID of the business.",
    example: "AAKCS4821R",
    format: /^[A-Z]{5}\d{4}[A-Z]$/,
  },
  gstin: {
    hint: "GST Identification Number. The 15-character number on your GST certificate.",
    example: "33AAKCS4821R1Z5",
    format: /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/,
  },
  iec_code: {
    hint: "Importer Exporter Code. Issued by DGFT and required to export from India.",
    example: "AAKCS4821R",
    format: /^([A-Z]{5}\d{4}[A-Z]|\d{10})$/,
  },
  udyam_number: {
    hint: "Udyam registration. Your MSME registration number.",
    example: "UDYAM-TN-31-0047815",
    format: /^UDYAM[A-Z]{2}\d{9}$/,
  },
};

// Advisory only: the server decides what is accepted, so these never block.
export function identityWarnings(entered: Record<string, string>) {
  const out: Partial<Record<IdentityKey, string>> = {};
  for (const key of Object.keys(identityHelp) as IdentityKey[]) {
    const value = normalize(entered[key]),
      { format, example } = identityHelp[key];
    if (value && format && !format.test(value))
      out[key] =
        `This does not look like the usual format (for example ${example}).`;
  }
  const pan = normalize(entered.pan),
    gstin = normalize(entered.gstin);
  if (!out.gstin && !out.pan && pan && gstin && gstin.slice(2, 12) !== pan)
    out.gstin =
      "A GSTIN normally contains the PAN of the same business. These two do not match.";
  return out;
}

export type Owner = { name: string; share: string };
export function parseOwners(text: unknown): Owner[] {
  return String(text ?? "")
    .split(/[;\n]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^(.*?)\s*\((\d*\.?\d+)\s*%\)$/);
      return m ? { name: m[1].trim(), share: m[2] } : { name: part, share: "" };
    });
}
export const formatOwners = (owners: Owner[]) =>
  owners
    .map((o) => ({
      name: o.name.replace(/[;\n]/g, " ").trim(),
      share: o.share.trim(),
    }))
    .filter((o) => o.name)
    .map((o) => (o.share ? `${o.name} (${o.share}%)` : o.name))
    .join("; ");
export const ownershipTotal = (owners: Owner[]) =>
  Math.round(
    owners.reduce((sum, o) => sum + (Number(o.share) || 0), 0) * 1e6,
  ) / 1e6;

// The connect action reports its seeded summary inside a notice string.
export function parseSourceNotice(notice: string | undefined) {
  const m = notice?.match(/^Seeded (.*?) summary loaded: (\{[\s\S]*\})$/);
  if (!m) return null;
  try {
    const summary = JSON.parse(m[2]);
    return summary && typeof summary === "object"
      ? { provider: m[1], summary: summary as Record<string, unknown> }
      : null;
  } catch {
    return null;
  }
}
export function summaryRows(summary: Record<string, unknown>, limit = 4) {
  return Object.entries(summary)
    .filter(([, v]) => ["string", "number", "boolean"].includes(typeof v))
    .slice(0, limit)
    .map(([key, v]) => {
      const name = key.replace(/_inr$/i, "").replaceAll("_", " ");
      if (typeof v === "boolean") return [name, v ? "Yes" : "No"];
      if (typeof v === "number")
        return [
          name,
          /inr|amount|turnover|revenue|inflow|outflow|balance|sales/i.test(key)
            ? new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: "INR",
                maximumFractionDigits: 0,
              }).format(v)
            : new Intl.NumberFormat("en-IN").format(v),
        ];
      return [name, String(v)];
    });
}
