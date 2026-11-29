import { normalize } from "./identity";
import type { IdentityKey } from "./onboarding";

export type ProvenanceTag = "GSTN" | "DGFT" | "UDYAM" | "MCA" | "AA" | "UPLOAD";

export type McaPerson = {
  name: string;
  role: string;
  share: string;
  pan: string;
  kycVerified: boolean;
  signatory: boolean;
  source: ProvenanceTag;
};

export type CompanyLookupSuccess = {
  ok: true;
  matchedRegistry: boolean;
  enterpriseSize?: string;
  fields: Partial<Record<IdentityKey, string>>;
  sources: Partial<Record<IdentityKey, ProvenanceTag>>;
  people: McaPerson[];
};

export type CompanyLookupResult =
  CompanyLookupSuccess | { ok: false; error: string };

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;

export const SUNDARAM_GSTIN = "33AAKCS4821R1Z5";

export const SUNDARAM_MCA_PEOPLE: McaPerson[] = [
  {
    name: "R. Sundaram",
    role: "Managing Director",
    share: "60",
    pan: "ABFPS1942K",
    kycVerified: true,
    signatory: true,
    source: "MCA",
  },
  {
    name: "Meenakshi Sundaram",
    role: "Director",
    share: "40",
    pan: "ADKPS7310M",
    kycVerified: true,
    signatory: false,
    source: "MCA",
  },
];

// Stubbed GSTN, DGFT, Udyam and MCA registry lookup for demo & pre-fill.
export function lookupCompanyByGstin(rawGstin: string): CompanyLookupResult {
  const gstin = normalize(rawGstin);
  if (!GSTIN_RE.test(gstin)) {
    return {
      ok: false,
      error: "Enter a valid 15-character GSTIN (for example 33AAKCS4821R1Z5).",
    };
  }
  if (gstin === SUNDARAM_GSTIN) {
    return {
      ok: true,
      matchedRegistry: true,
      enterpriseSize: "Medium",
      fields: {
        gstin,
        legal_name: "Sundaram Knitwear Exports Private Limited",
        address: "14/2 Avinashi Road, Tiruppur 641603, Tamil Nadu, India",
        pan: "AAKCS4821R",
        iec_code: "AAKCS4821R",
        udyam_number: "UDYAM-TN-31-0047815",
      },
      sources: {
        gstin: "GSTN",
        legal_name: "GSTN",
        address: "GSTN",
        pan: "GSTN",
        iec_code: "DGFT",
        udyam_number: "UDYAM",
      },
      people: SUNDARAM_MCA_PEOPLE.map((p) => ({ ...p })),
    };
  }
  const pan = gstin.slice(2, 12);
  return {
    ok: true,
    matchedRegistry: false,
    fields: {
      gstin,
      pan,
      iec_code: pan,
    },
    sources: {
      gstin: "GSTN",
      pan: "GSTN",
      iec_code: "DGFT",
    },
    people: [],
  };
}
