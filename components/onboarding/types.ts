import type { Result } from "@/components/action";
import type { Owner } from "@/lib/onboarding";
export type Run = (state: Result, data: FormData) => Promise<Result>;
export type SourceKind = "account_aggregator" | "gst" | "accounting";
export const sourceKinds: SourceKind[] = [
  "account_aggregator",
  "gst",
  "accounting",
];
export type Exporter = {
  legal_name?: string | null;
  address?: string | null;
  pan?: string | null;
  gstin?: string | null;
  iec_code?: string | null;
  udyam_number?: string | null;
  kyc_status?: string | null;
  kyc_expires_at?: string | null;
  sanctions_status?: string | null;
  credit_score?: number | null;
  credit_limit?: number | null;
  limit_used?: number | null;
  score_explanation?: {
    risk_rating?: string;
    reasons?: string[];
    missing_data?: string[];
    owners?: string;
  } | null;
};
export type SourceState = {
  status: "idle" | "connecting" | "connected" | "failed";
  provider?: string;
  rows?: string[][];
  note?: string;
  error?: string;
};
export type Saved = {
  identity: Record<string, string>;
  sources: Record<SourceKind, SourceState>;
  consent: boolean;
  owners: Owner[];
  reached: number;
};
export type StepProps = {
  exporter: Exporter | null;
  saved: Saved;
  update: (patch: Partial<Saved> | ((s: Saved) => Partial<Saved>)) => void;
  go: (step: number) => void;
  readOnly: boolean;
  preview: boolean;
};
