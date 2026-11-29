"use client";
import { useActionState, useEffect, useState } from "react";
import { Check, FileText, Send } from "lucide-react";
import { useDemoReadOnly } from "@/components/action";
import {
  signAndSend,
  type ApplyActionState,
} from "@/app/(workspace)/orders/[id]/apply/actions";

export interface ApplyStepItem {
  title: string;
  detail: string;
}

export interface ApplyFieldItem {
  label: string;
  value: string;
  source: string;
  kind?: "confirm" | "sign";
  mono?: boolean;
}

export interface ApplyFormSection {
  title: string;
  fields: ApplyFieldItem[];
}

export function ApplyView({
  orderId,
  buyerName,
  subtitle,
  lcAmountLabel,
  borrowLabel,
  rateLine,
  steps,
  sections,
  alreadySent,
  sentDateLabel,
  initialFormDocId,
}: {
  orderId: string;
  buyerName: string;
  subtitle: string;
  lcAmountLabel: string;
  borrowLabel: string;
  rateLine: string;
  steps: ApplyStepItem[];
  sections: ApplyFormSection[];
  alreadySent: boolean;
  sentDateLabel: string;
  initialFormDocId: string | null;
}) {
  const readOnly = useDemoReadOnly();
  const [step, setStep] = useState(alreadySent ? steps.length : 0);
  const [ie, setIe] = useState(alreadySent);
  const [toast, setToast] = useState<string | null>(null);
  const [state, action, pending] = useActionState<ApplyActionState, FormData>(
    signAndSend,
    alreadySent
      ? { ok: true, formDocId: initialFormDocId ?? undefined }
      : {},
  );

  const sent = alreadySent || Boolean(state.ok);
  const formDocId = state.formDocId ?? initialFormDocId;
  const totalFields = sections.reduce((n, s) => n + s.fields.length, 0);
  const ready = step >= steps.length;
  const filledCount =
    step >= 5
      ? totalFields
      : step >= 4
        ? Math.round(totalFields * 0.55)
        : 0;

  useEffect(() => {
    if (alreadySent) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setStep(steps.length);
      return;
    }
    let cancelled = false;
    let current = 0;
    const tick = () => {
      if (cancelled) return;
      if (current < steps.length) {
        current += 1;
        setStep(current);
        setTimeout(tick, current === 4 ? 750 : 500);
      }
    };
    const timer = setTimeout(tick, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [alreadySent, steps.length]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  }

  let fieldIdx = 0;

  return (
    <div className="tp-body">
      <div className="tp-titlerow">
        <div>
          <h1>{buyerName}</h1>
          <p className="tp-lead">
            {subtitle} · <span className="mono">{lcAmountLabel}</span>
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <div
            className="mono"
            style={{
              fontSize: 22,
              fontWeight: 500,
              letterSpacing: "-0.02em",
            }}
          >
            {borrowLabel}
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            {rateLine}
          </div>
        </div>
      </div>

      <div className="tp-apply">
        <div className="tp-panel">
          <div className="tp-ph">
            <b>
              {sent
                ? "Application sent"
                : ready
                  ? "Application ready"
                  : "Preparing your application"}
            </b>
            <span>
              {Math.min(step, steps.length)} of {steps.length}
            </span>
          </div>
          <div className="tp-run">
            {steps.map((s, i) => {
              const cls = i < step ? "done" : i === step ? "now" : "wait";
              return (
                <div className={`tp-st ${cls}`} key={s.title}>
                  <span className="tp-ic">
                    {cls === "done" && <Check size={11} strokeWidth={2.5} />}
                  </span>
                  <span>
                    <span style={{ fontWeight: cls === "wait" ? 400 : 500 }}>
                      {s.title}
                    </span>
                    {cls === "done" && <div className="tp-d">{s.detail}</div>}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="tp-panel tp-form">
          <div className="tp-fh">
            <div>
              <b style={{ fontWeight: 600, display: "block" }}>
                Application for Disbursement of Packing Credit
              </b>
              <span className="muted" style={{ fontSize: 12 }}>
                Bandhan Bank · Annexure 3, rev. 21.09.2024 · Tiruppur branch
              </span>
            </div>
            {formDocId ? (
              <a
                className="tp-btn"
                href={`/api/document/${formDocId}`}
                target="_blank"
                rel="noreferrer"
              >
                <FileText size={15} />
                Preview PDF
              </a>
            ) : (
              <button
                type="button"
                className="tp-btn"
                onClick={() =>
                  showToast(
                    "PDF is generated on Bandhan's Annexure 3 form when you send",
                  )
                }
              >
                <FileText size={15} />
                Preview PDF
              </button>
            )}
          </div>

          {sent && (
            <div className="tp-sent">
              <span style={{ color: "var(--green)" }}>
                <Check size={18} />
              </span>
              <span>
                <b style={{ fontWeight: 600, display: "block" }}>
                  Sent to Bandhan Bank, Tiruppur
                </b>
                <span className="muted" style={{ fontSize: 12 }}>
                  Form, LC and documents emailed on {sentDateLabel}. We&apos;ll
                  message you on iMessage when Bandhan replies with a quote.
                </span>
              </span>
            </div>
          )}

          {sections.map((sec) => (
            <div key={sec.title}>
              <div className="tp-fsec">{sec.title}</div>
              {sec.fields.map((f) => {
                const isFilled = fieldIdx++ < filledCount;
                const need =
                  isFilled && (f.kind === "confirm" || f.kind === "sign");
                const isDone =
                  (f.kind === "confirm" && ie) || (f.kind === "sign" && sent);
                const srcLabel = !isFilled
                  ? ""
                  : f.kind === "sign"
                    ? sent
                      ? "e-signed"
                      : "you sign"
                    : f.kind === "confirm"
                      ? ie
                        ? "confirmed"
                        : "confirm"
                      : f.source;

                return (
                  <div
                    key={f.label}
                    className={`tp-f${isFilled ? "" : " pending"}${need && !isDone ? " need" : ""}`}
                  >
                    <span className="k">{f.label}</span>
                    <span className={`v${f.mono ? " mono" : ""}`}>
                      {isFilled ? f.value : "——————"}
                    </span>
                    <span className="src">{srcLabel}</span>
                  </div>
                );
              })}
            </div>
          ))}

          {!sent && (
            <form action={action} className="tp-sendbar">
              <input type="hidden" name="orderId" value={orderId} />
              <label htmlFor="ie-confirm">
                <input
                  type="checkbox"
                  id="ie-confirm"
                  name="ie"
                  checked={ie}
                  disabled={!ready || pending}
                  onChange={(e) => setIe(e.target.checked)}
                />
                Interest equalisation applies to us
              </label>
              <span className="tp-grow" />
              <span
                className="muted"
                style={{
                  fontSize: 12,
                  color: state.error ? "var(--red)" : undefined,
                }}
              >
                {state.error
                  ? state.error
                  : readOnly
                    ? "Demo is read-only (set DEMO_ALLOW_WRITES=true to email Bandhan)"
                    : ready
                      ? ie
                        ? "You sign with Aadhaar e-sign when you send"
                        : "Confirm 1 item to send"
                      : "Filling the form…"}
              </span>
              <button
                type="submit"
                className="tp-btn primary lg"
                disabled={!ready || !ie || pending || readOnly}
              >
                <Send size={15} />
                {pending ? "Sending…" : "Sign and send to Bandhan"}
              </button>
            </form>
          )}
        </div>
      </div>

      {toast && <div className="tp-toast">{toast}</div>}
    </div>
  );
}
