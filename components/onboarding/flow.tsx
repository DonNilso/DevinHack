"use client";
import { Check, FlaskConical } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useDemoReadOnly } from "@/components/action";
import { identityFields } from "@/lib/identity";
import { SUNDARAM_GSTIN, SUNDARAM_MCA_PEOPLE } from "@/lib/lookup";
import { parseOwners, steps } from "@/lib/onboarding";
import { IdentityStep } from "./identity-step";
import { PassportStep } from "./passport-step";
import { SourcesStep } from "./sources-step";
import {
  sourceKinds,
  type ConsentChoices,
  type Exporter,
  type RemoveAction,
  type Run,
  type Saved,
  type SourceKind,
  type SourceState,
  type UploadAction,
} from "./types";
import { VerificationStep } from "./verification-step";
import { Welcome } from "./welcome";
import "./onboarding.css";

const idle = () =>
  Object.fromEntries(sourceKinds.map((k) => [k, { status: "idle" }])) as Record<
    SourceKind,
    SourceState
  >;
const defaultConsents: ConsentChoices = {
  account_aggregator: false,
  gst: false,
  accounting: false,
  share_with_banks: false,
};

function initial(exporter: Exporter | null): Saved {
  const parsedOwners = parseOwners(exporter?.score_explanation?.owners);
  const isSundaram = exporter?.gstin?.trim().toUpperCase() === SUNDARAM_GSTIN;
  const useMca = !parsedOwners.length && isSundaram;
  const owners = useMca
    ? SUNDARAM_MCA_PEOPLE.map((p) => ({ name: p.name, share: p.share }))
    : parsedOwners.length
      ? parsedOwners
      : [{ name: "", share: "" }];
  const ownerMeta = useMca
    ? SUNDARAM_MCA_PEOPLE.map((p) => ({
        role: p.role,
        pan: p.pan,
        kycVerified: p.kycVerified,
        source: p.source,
      }))
    : owners.map(() => ({}));
  const savedSig = exporter?.score_explanation?.authorised_signatory?.trim();
  const savedSigName = savedSig?.split(",")[0]?.trim().toLowerCase();
  const restoredSigIndex = savedSigName
    ? owners.findIndex((o) => o.name.trim().toLowerCase() === savedSigName)
    : -1;
  return {
    identity: Object.fromEntries(
      Object.keys(identityFields).map((k) => [
        k,
        String(exporter?.[k as keyof Exporter] ?? ""),
      ]),
    ),
    provenance: isSundaram
      ? {
          legal_name: "GSTN",
          address: "GSTN",
          pan: "GSTN",
          gstin: "GSTN",
          iec_code: "DGFT",
          udyam_number: "UDYAM",
        }
      : {},
    enterpriseSize: isSundaram ? "Medium" : undefined,
    sources: idle(),
    consent: false,
    consents: { ...defaultConsents },
    uploads: {},
    owners,
    ownerMeta,
    signatoryIndex: restoredSigIndex >= 0 ? restoredSigIndex : 0,
    notifyChannels: Array.isArray(exporter?.score_explanation?.notify_channels)
      ? exporter.score_explanation.notify_channels
      : ["email", "imessage"],
    termsAccepted: false,
    reached: 0,
  };
}

export const onboardingDraftKey = "tradepassport-onboarding";
// Drafts live in sessionStorage; drop them when a visitor leaves the shared demo.
export function ClearOnboardingDraft() {
  useEffect(() => {
    try {
      sessionStorage.removeItem(onboardingDraftKey);
    } catch {}
  }, []);
  return null;
}

export function OnboardingFlow({
  step,
  exporter,
  actions,
  preview = false,
  storageKey = onboardingDraftKey,
}: {
  step: number;
  exporter: Exporter | null;
  actions: {
    identity: Run;
    connect: Run;
    verify: Run;
    upload?: UploadAction;
    remove?: RemoveAction;
  };
  preview?: boolean;
  storageKey?: string;
}) {
  const router = useRouter(),
    path = usePathname(),
    readOnly = useDemoReadOnly(),
    [saved, setSaved] = useState(() => initial(exporter)),
    [loaded, setLoaded] = useState(false);
  // Entered information survives reloads and server redirects between steps.
  useEffect(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (stored)
        setSaved((s) => ({
          ...s,
          ...stored,
          provenance: { ...s.provenance, ...(stored.provenance ?? {}) },
          consents: { ...defaultConsents, ...(stored.consents ?? {}) },
          uploads: { ...(stored.uploads ?? {}) },
          ownerMeta: Array.isArray(stored.ownerMeta)
            ? stored.ownerMeta
            : s.ownerMeta,
          notifyChannels: Array.isArray(stored.notifyChannels)
            ? stored.notifyChannels
            : s.notifyChannels,
          sources: Object.fromEntries(
            sourceKinds.map((k) => [
              k,
              stored.sources?.[k]?.status === "connected"
                ? stored.sources[k]
                : { status: "idle" },
            ]),
          ) as Saved["sources"],
        }));
    } catch {}
    setLoaded(true);
  }, [storageKey]);
  useEffect(() => {
    if (loaded) sessionStorage.setItem(storageKey, JSON.stringify(saved));
  }, [saved, loaded, storageKey]);
  useEffect(() => {
    if (loaded)
      setSaved((s) => (s.reached >= step ? s : { ...s, reached: step }));
  }, [step, loaded]);
  const update = useCallback(
      (patch: Partial<Saved> | ((s: Saved) => Partial<Saved>)) =>
        setSaved((s) => ({
          ...s,
          ...(typeof patch === "function" ? patch(s) : patch),
        })),
      [],
    ),
    go = useCallback(
      (n: number) => {
        router.push(`${path}?step=${n}`);
        window.scrollTo({ top: 0 });
      },
      [router, path],
    );
  const props = {
    exporter,
    saved,
    update,
    go,
    readOnly,
    preview,
    upload: actions.upload,
    remove: actions.remove,
  };
  const progressPct = Math.round((step / (steps.length - 1)) * 100);
  return (
    <div className="ob">
      {preview && (
        <p className="ob-banner">
          <FlaskConical size={15} aria-hidden />
          <span>
            <strong>Development preview.</strong> Every figure and result on
            these screens is synthetic. No bank, tax, sanctions or credit check
            is performed.
          </span>
        </p>
      )}
      {step > 0 && (
        <nav className="ob-progress" aria-label="Onboarding progress">
          <div className="ob-bar" aria-hidden>
            <div style={{ width: `${progressPct}%` }} />
          </div>
          <ol>
            {steps.map((s, i) => {
              const state =
                  i === step ? "current" : i < step ? "done" : "upcoming",
                open = i <= Math.max(saved.reached, step) && i !== step;
              return (
                <li key={s.key} className={`ob-${state}`}>
                  <button
                    type="button"
                    disabled={!open}
                    aria-current={i === step ? "step" : undefined}
                    onClick={() => go(i)}
                  >
                    <span className="ob-dot">
                      {i < step ? <Check size={14} /> : i + 1}
                    </span>
                    <span className="ob-step-name">{s.name}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <div className="ob-body" key={step}>
        {step === 0 ? (
          <Welcome {...props} />
        ) : step === 1 ? (
          <IdentityStep {...props} run={actions.identity} />
        ) : step === 2 ? (
          <SourcesStep {...props} run={actions.connect} />
        ) : step === 3 ? (
          <VerificationStep {...props} run={actions.verify} />
        ) : (
          <PassportStep {...props} />
        )}
      </div>
    </div>
  );
}
