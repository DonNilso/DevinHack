"use client";
import { BookOpenCheck, Landmark, ReceiptText, RotateCcw } from "lucide-react";
import { parseSourceNotice, summaryRows } from "@/lib/onboarding";
import { Heading, Nav, Next, Status, call } from "./ui";
import { UploadRow } from "./upload-row";
import {
  sourceKinds,
  type ConsentKey,
  type Run,
  type SourceKind,
  type StepProps,
} from "./types";

export const sourceInfo: Record<
  SourceKind,
  {
    Icon: typeof Landmark;
    name: string;
    via: string;
    provides: string;
    why: string;
  }
> = {
  account_aggregator: {
    Icon: Landmark,
    name: "Business bank account",
    via: "Account Aggregator · Setu sandbox",
    provides: "24-month summary of inflows, balances, EMIs and bounces.",
    why: "Shows partner banks steady cash flow without sending paper statements.",
  },
  gst: {
    Icon: ReceiptText,
    name: "GST returns",
    via: "GSTN · GSTR-1 & GSTR-3B",
    provides: "Export turnover, HSN breakdown and on-time filing record.",
    why: "Confirms export history without manual return uploads.",
  },
  accounting: {
    Icon: BookOpenCheck,
    name: "Accounting software",
    via: "Zoho Books or Tally",
    provides: "Open receivables, payables and average days to get paid (DSO).",
    why: "Pre-fills your buyers and helps size working capital per order.",
  },
};

const consentItems: Array<{
  key: ConsentKey;
  title: string;
  required?: boolean;
  reads: string;
  purpose: string;
  basis: string;
}> = [
  {
    key: "account_aggregator",
    title: "Bank statements via Account Aggregator",
    required: true,
    reads: "Read-only 24-month account summary via RBI-licensed AA (Setu).",
    purpose: "Assess monthly cash flow, existing EMIs and repayment capacity.",
    basis: "Explicit consent under DPDP Act, 2023 (read-only FIU pull).",
  },
  {
    key: "gst",
    title: "GST returns",
    required: true,
    reads: "GSTR-1 and GSTR-3B filing status and 12-month export turnover.",
    purpose: "Verify export sales and filing discipline.",
    basis: "Explicit consent under DPDP Act, 2023.",
  },
  {
    key: "accounting",
    title: "Invoices from Zoho Books or Tally",
    required: true,
    reads: "Export invoices, buyer names and open receivables.",
    purpose:
      "Pre-fill future applications and measure average collection days.",
    basis: "Explicit consent under DPDP Act, 2023.",
  },
  {
    key: "share_with_banks",
    title: "Share profile with partner banks",
    reads: "Your verified Trade Passport summary and attached documents.",
    purpose:
      "Submit packing-credit applications only when you confirm an order.",
    basis: "Optional consent under DPDP Act, 2023.",
  },
];

const explain = (error: string) =>
  /No seeded source summary/i.test(error)
    ? "No data is available for this source, so it was not connected."
    : /identity first/i.test(error)
      ? "Complete your business identity first, then connect this source."
      : "The connection did not complete. Nothing was shared. Please try again.";

export function SourcesStep({
  saved,
  update,
  go,
  preview,
  readOnly,
  upload,
  remove,
  run,
}: StepProps & { run: Run }) {
  const { sources, consents, uploads } = saved,
    requiredConsent =
      consents.account_aggregator && consents.gst && consents.accounting,
    allConsents = consentItems.every((c) => consents[c.key]),
    connected = sourceKinds.filter(
      (k) =>
        sources[k].status === "connected" ||
        (k === "account_aggregator" && Boolean(uploads.bank_statement)),
    ),
    busy = sourceKinds.some((k) => sources[k].status === "connecting"),
    left = sourceKinds.length - connected.length;

  function toggleConsent(key: ConsentKey, checked: boolean) {
    update((s) => {
      const next = { ...s.consents, [key]: checked };
      return {
        consents: next,
        consent: next.account_aggregator && next.gst && next.accounting,
      };
    });
  }

  function acceptAllConsents() {
    const next = {
      account_aggregator: true,
      gst: true,
      accounting: true,
      share_with_banks: true,
    };
    update({ consents: next, consent: true });
  }

  async function connect(kind: SourceKind) {
    if (!consents[kind]) return;
    const set = (state: (typeof sources)[SourceKind]) =>
      update((s) => ({ sources: { ...s.sources, [kind]: state } }));
    set({ status: "connecting" });
    const result = await call(run, { kind });
    const parsed = parseSourceNotice(result.notice);
    set(
      result.error || !result.notice
        ? {
            status: "failed",
            error: result.error ?? "No connection was reported.",
          }
        : parsed
          ? {
              status: "connected",
              provider: parsed.provider,
              rows: summaryRows(parsed.summary),
            }
          : { status: "connected", note: result.notice },
    );
  }

  async function connectAll() {
    const pendingKinds = sourceKinds.filter(
      (k) => consents[k] && sources[k].status !== "connected",
    );
    await Promise.all(pendingKinds.map((k) => connect(k)));
  }

  return (
    <>
      <Heading title="Consent & financial data">
        Approve what we may read under the DPDP Act, then connect your three
        sources once so every future application fills itself in.
      </Heading>
      <p className="ob-demo">
        <strong>{preview ? "Synthetic preview data" : "Demo data"}</strong>
        {preview
          ? "These connections return made-up sample summaries. No bank, GST or accounting system is contacted."
          : "These connections read sample summaries stored for this demo business. They are not live bank, GST or accounting feeds."}
      </p>

      <div className="ob-consent">
        <div className="ob-consent-head">
          <div>
            <h2>Data access consent</h2>
            <p className="ob-section-lead">
              Read-only access under the Digital Personal Data Protection (DPDP)
              Act. You can revoke any consent at any time in Profile.
            </p>
          </div>
          {!allConsents && (
            <button
              type="button"
              className="button secondary"
              onClick={acceptAllConsents}
            >
              Accept all
            </button>
          )}
        </div>
        <div className="ob-consent-list">
          {consentItems.map((item) => (
            <label key={item.key} className="ob-consent-item">
              <input
                type="checkbox"
                checked={consents[item.key]}
                onChange={(e) => toggleConsent(item.key, e.target.checked)}
              />
              <div>
                <div className="ob-consent-title">
                  <strong>{item.title}</strong>
                  <span className="ob-tag">
                    {item.required ? "required" : "optional"}
                  </span>
                </div>
                <p>
                  <span>Reads:</span> {item.reads} <span>Used for:</span>{" "}
                  {item.purpose} <span>Basis:</span> {item.basis}
                </p>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div className="ob-sources-bar">
        <span>
          {connected.length} of {sourceKinds.length} sources connected
        </span>
        {left > 0 && (
          <button
            type="button"
            className="button ob-primary"
            disabled={!requiredConsent || busy}
            onClick={connectAll}
          >
            {busy ? "Connecting…" : "Connect all"}
          </button>
        )}
      </div>

      <div className="ob-sources">
        {sourceKinds.map((kind) => {
          const { Icon, name, via, provides, why } = sourceInfo[kind],
            s = sources[kind];
          return (
            <section key={kind} className={`ob-source ob-source-${s.status}`}>
              <div className="between">
                <span className="ob-icon">
                  <Icon size={20} aria-hidden />
                </span>
                {s.status === "connected" ? (
                  <Status tone="green">Connected</Status>
                ) : s.status === "connecting" ? (
                  <Status tone="blue">Connecting…</Status>
                ) : s.status === "failed" ? (
                  <Status tone="red">Not connected</Status>
                ) : consents[kind] ? (
                  <Status tone="grey">Not connected</Status>
                ) : (
                  <Status tone="amber">Needs your consent</Status>
                )}
              </div>
              <div>
                <h3>{name}</h3>
                <small>{via}</small>
              </div>
              <dl>
                <dt>What we read</dt>
                <dd>{provides}</dd>
                <dt>Why it helps</dt>
                <dd>{why}</dd>
              </dl>
              {s.status === "connected" && (
                <div className="ob-summary">
                  <small>
                    {preview ? "SYNTHETIC" : "DEMO"} SUMMARY
                    {s.provider ? ` · ${s.provider.toUpperCase()}` : ""}
                  </small>
                  {s.rows?.length ? (
                    s.rows.map(([k, v]) => (
                      <div key={k} className="between">
                        <span>{k}</span>
                        <span className="mono">{v}</span>
                      </div>
                    ))
                  ) : (
                    <p>{s.note ?? "Summary received."}</p>
                  )}
                </div>
              )}
              {s.status === "failed" && (
                <p role="alert" className="ob-source-error">
                  {explain(s.error ?? "")}
                </p>
              )}
              {s.status !== "connected" && (
                <button
                  type="button"
                  className={`button ${s.status === "failed" ? "secondary" : ""}`}
                  disabled={!consents[kind] || s.status === "connecting"}
                  onClick={() => connect(kind)}
                >
                  {s.status === "failed" ? (
                    <>
                      <RotateCcw size={15} /> Try again
                    </>
                  ) : s.status === "connecting" ? (
                    "Connecting…"
                  ) : (
                    "Connect"
                  )}
                </button>
              )}
            </section>
          );
        })}
      </div>

      <section className="ob-uploads" aria-label="Bank statement fallback">
        <h2>Bank statement fallback</h2>
        <p className="ob-section-lead">
          Only needed if your bank is not supported on Account Aggregator.
        </p>
        <div className="ob-upload-list">
          <UploadRow
            label="24 months of bank statements"
            optional
            hint="Combined PDF statement for your primary operating account."
            docKind="bank_statement"
            slot="bank_statement"
            fileNamePrefix="bank_statement"
            value={uploads.bank_statement}
            onChange={(doc) =>
              update((s) => {
                const next = { ...s.uploads };
                if (doc) next.bank_statement = doc;
                else delete next.bank_statement;
                return { uploads: next };
              })
            }
            uploadAction={upload}
            removeAction={remove}
            preview={preview}
            readOnly={readOnly}
          />
        </div>
      </section>

      <Nav
        onBack={() => go(1)}
        finishLaterHref={preview ? null : "/profile"}
        hint={
          !requiredConsent
            ? "Tick the required consent boxes, then connect each source."
            : left
              ? `Connect ${left} more ${left === 1 ? "source" : "sources"} to continue.`
              : undefined
        }
        next={
          <Next
            disabled={!requiredConsent || !!left || busy}
            onClick={() => go(3)}
          >
            Continue
          </Next>
        }
      />
    </>
  );
}
