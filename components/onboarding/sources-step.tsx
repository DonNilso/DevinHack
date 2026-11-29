"use client";
import {
  BookOpenCheck,
  Eye,
  Landmark,
  Lock,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { parseSourceNotice, summaryRows } from "@/lib/onboarding";
import { Heading, Nav, Next, Status, call } from "./ui";
import {
  sourceKinds,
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
    via: "Through Account Aggregator",
    provides: "A summary of money coming in and going out of your account.",
    why: "Shows a bank that your business has steady cash flow.",
  },
  gst: {
    Icon: ReceiptText,
    name: "GST returns",
    via: "From your GST filings",
    provides: "Your reported sales and how regularly you file.",
    why: "Confirms your turnover without sending paper returns.",
  },
  accounting: {
    Icon: BookOpenCheck,
    name: "Accounting software",
    via: "From your books of account",
    provides: "What customers owe you and what you owe suppliers.",
    why: "Helps estimate how much working capital an order needs.",
  },
};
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
  run,
}: StepProps & { run: Run }) {
  const { sources, consent } = saved,
    connected = sourceKinds.filter((k) => sources[k].status === "connected"),
    busy = sourceKinds.some((k) => sources[k].status === "connecting"),
    left = sourceKinds.length - connected.length;
  async function connect(kind: SourceKind) {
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
  return (
    <>
      <Heading title="Connect your financial data">
        Banks ask for the same proof again and again. Connect these three
        sources once and we will reuse them for every application.
      </Heading>
      <p className="ob-demo">
        <strong>{preview ? "Synthetic preview data" : "Demo data"}</strong>
        {preview
          ? "These connections return made-up sample summaries. No bank, GST or accounting system is contacted."
          : "These connections read sample summaries stored for this demo business. They are not live bank, GST or accounting feeds."}
      </p>
      <div className="ob-consent">
        <ul>
          <li>
            <Eye size={16} aria-hidden />
            <span>
              <strong>Read-only.</strong> We can view summaries. We can never
              move money or change your records.
            </span>
          </li>
          <li>
            <Lock size={16} aria-hidden />
            <span>
              <strong>Private.</strong> Your data is used only to prepare your
              own financing applications.
            </span>
          </li>
          <li>
            <ShieldCheck size={16} aria-hidden />
            <span>
              <strong>Your decision.</strong> Nothing is sent to a bank until
              you confirm an application.
            </span>
          </li>
        </ul>
        <label className="ob-check">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => update({ consent: e.target.checked })}
          />
          <span>
            I agree to share read-only summaries of these sources with Trade
            Passport to prepare my financing applications.
          </span>
        </label>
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
                ) : consent ? (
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
                  disabled={!consent || s.status === "connecting"}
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
      <Nav
        onBack={() => go(1)}
        hint={
          !consent
            ? "Tick the consent box, then connect each source."
            : left
              ? `Connect ${left} more ${left === 1 ? "source" : "sources"} to continue.`
              : undefined
        }
        next={
          <Next disabled={!consent || !!left || busy} onClick={() => go(3)}>
            Continue
          </Next>
        }
      />
    </>
  );
}
