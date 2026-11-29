import type { Result } from "@/components/action";
import type { ProvenanceTag } from "@/lib/lookup";
import type { Owner } from "@/lib/onboarding";
export type Run = (state: Result, data: FormData) => Promise<Result>;
export type SourceKind = "account_aggregator" | "gst" | "accounting";
export const sourceKinds: SourceKind[] = [
  "account_aggregator",
  "gst",
  "accounting",
];
export type UploadKind = "kyc" | "bank_statement" | "ecgc_cover";
export type UploadedDoc = {
  name: string;
  storagePath?: string;
  documentId?: string;
  localOnly?: boolean;
};
export type UploadResult =
  | { ok: true; doc: UploadedDoc; extracted?: Record<string, string> }
  | { ok: false; error: string };
export type UploadAction = (data: FormData) => Promise<UploadResult>;
export type RemoveResult = { ok: true } | { ok: false; error: string };
export type RemoveAction = (documentId: string) => Promise<RemoveResult>;
export type ConsentKey =
  | "account_aggregator"
  | "gst"
  | "accounting"
  | "share_with_banks";
export type ConsentChoices = Record<ConsentKey, boolean>;
export type NotifyChannel = "imessage" | "whatsapp" | "email";
export type OwnerMeta = {
  role?: string;
  pan?: string;
  kycVerified?: boolean;
  source?: ProvenanceTag;
};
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
    authorised_signatory?: string;
    notify_channels?: NotifyChannel[];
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
  provenance: Partial<Record<string, ProvenanceTag>>;
  enterpriseSize?: string;
  sources: Record<SourceKind, SourceState>;
  consent: boolean;
  consents: ConsentChoices;
  uploads: Record<string, UploadedDoc>;
  owners: Owner[];
  ownerMeta: OwnerMeta[];
  signatoryIndex: number;
  notifyChannels: NotifyChannel[];
  termsAccepted: boolean;
  reached: number;
};
export type StepProps = {
  exporter: Exporter | null;
  saved: Saved;
  update: (patch: Partial<Saved> | ((s: Saved) => Partial<Saved>)) => void;
  go: (step: number) => void;
  readOnly: boolean;
  preview: boolean;
  upload?: UploadAction;
  remove?: RemoveAction;
};
