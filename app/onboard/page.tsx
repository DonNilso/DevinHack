import { OnboardingFlow } from "@/components/onboarding/flow";
import type { Exporter } from "@/components/onboarding/types";
import { requireRole } from "@/lib/db";
import { getExporterProfile } from "@/lib/cache";
import { clampStep } from "@/lib/onboarding";
import {
  connect,
  identity,
  removeDocument,
  uploadDocument,
  verify,
} from "./actions";
const amount = (v: unknown) => (v == null ? null : Number(v));
export default async function Onboard({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  await requireRole("exporter");
  const [exp, { step: stepParam }] = await Promise.all([
      getExporterProfile(),
      searchParams,
    ]),
    requested = clampStep(stepParam),
    // Later steps need a saved business identity.
    step = exp ? requested : Math.min(1, requested);
  const exporter: Exporter | null = exp && {
    legal_name: exp.legal_name,
    address: exp.address,
    pan: exp.pan,
    gstin: exp.gstin,
    iec_code: exp.iec_code,
    udyam_number: exp.udyam_number,
    kyc_status: exp.kyc_status,
    kyc_expires_at: exp.kyc_expires_at,
    sanctions_status: exp.sanctions_status,
    credit_score: amount(exp.credit_score),
    credit_limit: amount(exp.credit_limit),
    limit_used: amount(exp.limit_used),
    score_explanation: exp.score_explanation,
  };
  return (
    <OnboardingFlow
      step={step}
      exporter={exporter}
      actions={{
        identity,
        connect,
        verify,
        upload: uploadDocument,
        remove: removeDocument,
      }}
    />
  );
}
