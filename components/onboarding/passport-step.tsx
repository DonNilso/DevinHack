"use client";
import { BadgeCheck, Layers3, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cash, label } from "@/lib/utils";
import { sourceInfo } from "./sources-step";
import { Nav, Status, ToneIcon, type Tone } from "./ui";
import { sourceKinds, type StepProps } from "./types";
import { assessed, day, kycValid } from "./verification-step";

export function PassportStep({ exporter: e, saved, go, preview }: StepProps) {
  const done = assessed(e),
    matched = e?.sanctions_status === "potential_match",
    kyc = kycValid(e),
    [notice, setNotice] = useState(false),
    // The checks cannot score without all three summaries, so a score implies they were read.
    connected = sourceKinds.filter(
      (k) => done || saved.sources[k].status === "connected",
    ),
    explanation = e?.score_explanation,
    available =
      e?.credit_limit != null ? e.credit_limit - (e.limit_used ?? 0) : null,
    status: { tone: Tone; text: string } = done
      ? { tone: "green", text: "Assessed" }
      : matched
        ? { tone: "red", text: "Under review" }
        : { tone: "amber", text: "Assessment pending" };
  const outstanding = [
    !e && "Save your business identity.",
    connected.length < sourceKinds.length &&
      "Connect all three financial data sources.",
    matched
      ? "A possible sanctions match must be reviewed by a person before an estimate can be issued."
      : !done && "Run the sanctions screening and financial assessment.",
  ].filter(Boolean) as string[];
  return (
    <>
      <header className="ob-heading">
        {done ? (
          <p className="ob-complete">
            <BadgeCheck size={16} aria-hidden /> Financial profile complete
          </p>
        ) : (
          <Status tone={status.tone}>Profile not complete yet</Status>
        )}
        <h1>
          {done
            ? "Your Trade Passport is ready"
            : "Your Trade Passport is almost ready"}
        </h1>
        <p>
          {done
            ? "This is your reusable financial identity. Use it each time you apply for export financing, without starting again."
            : "Some steps are still outstanding. Your passport will be complete once they are done."}
        </p>
      </header>
      <div className="ob-split ob-passport-row">
        <article className="ob-passport" aria-label="Trade Passport">
          <div className="between">
            <span className="ob-passport-brand">
              <Layers3 size={18} aria-hidden /> TRADE PASSPORT
            </span>
            <span className="ob-passport-tag">
              {preview ? "SYNTHETIC PREVIEW" : "DEMO PROFILE"}
            </span>
          </div>
          <div>
            <small>EXPORTER</small>
            <h2>{e?.legal_name || "Business name not saved"}</h2>
          </div>
          <dl className="ob-passport-grid">
            <div>
              <dt>IEC</dt>
              <dd>{e?.iec_code || "—"}</dd>
            </div>
            <div>
              <dt>GSTIN</dt>
              <dd>{e?.gstin || "—"}</dd>
            </div>
            <div>
              <dt>ASSESSMENT</dt>
              <dd className={`ob-on-dark-${status.tone}`}>{status.text}</dd>
            </div>
            <div>
              <dt>KYC</dt>
              <dd className={`ob-on-dark-${kyc ? "green" : "amber"}`}>
                {kyc
                  ? e?.kyc_expires_at
                    ? `Verified to ${day(e.kyc_expires_at)}`
                    : "Verified"
                  : "Not verified"}
              </dd>
            </div>
          </dl>
          <div>
            <small>CONNECTED SOURCES</small>
            <ul className="ob-passport-sources">
              {sourceKinds.map((k) => {
                const { Icon, name } = sourceInfo[k],
                  on = connected.includes(k);
                return (
                  <li key={k} className={on ? "" : "ob-off"}>
                    <Icon size={14} aria-hidden /> {name}
                    <span className="ob-sr">
                      {on ? " connected" : " not connected"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="ob-mrz" aria-hidden>
            {`TP<IND<${(e?.iec_code || "").toUpperCase()}<<${(
              e?.legal_name || ""
            )
              .toUpperCase()
              .replace(/[^A-Z0-9]+/g, "<")}`
              .padEnd(44, "<")
              .slice(0, 44)}
          </p>
        </article>
        <section className="ob-panel ob-indicators">
          <div>
            <p className="eyebrow">INDICATIVE FINANCING CAPACITY</p>
            <div className="metric">
              {done ? cash(e?.credit_limit ?? null) : "—"}
            </div>
            <p className="ob-caveat">
              {done
                ? "An estimate from your connected data. It is not a credit limit approved by a bank. A bank makes its own decision when you apply."
                : matched
                  ? "No estimate was issued because the sanctions screening needs a manual review."
                  : "Not available yet. It appears after the checks are complete."}
            </p>
          </div>
          <dl className="ob-facts">
            <div>
              <dt>Cash-flow score</dt>
              <dd className="mono">
                {done ? `${e?.credit_score} / 1000` : "—"}
              </dd>
            </div>
            <div>
              <dt>Risk rating</dt>
              <dd style={{ textTransform: "capitalize" }}>
                {done && explanation?.risk_rating
                  ? label(explanation.risk_rating)
                  : "—"}
              </dd>
            </div>
            <div>
              <dt>Sanctions screening</dt>
              <dd>
                {e?.sanctions_status === "clear"
                  ? "No match found"
                  : matched
                    ? "Possible match"
                    : "Not run"}
              </dd>
            </div>
            {done && !!e?.limit_used && (
              <div>
                <dt>Estimate not yet in use</dt>
                <dd className="mono">{cash(available)}</dd>
              </div>
            )}
          </dl>
          {done && !!explanation?.reasons?.length && (
            <div>
              <h3>Why this estimate</h3>
              <ul className="ob-list">
                {explanation.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          {done && !!explanation?.missing_data?.length && (
            <div>
              <h3>What would strengthen it</h3>
              <ul className="ob-list">
                {explanation.missing_data.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          {!done && (
            <div>
              <h3>Still to do</h3>
              <ul className="ob-checklist">
                {outstanding.map((o) => (
                  <li key={o}>
                    <ToneIcon tone={matched ? "red" : "amber"} />
                    <p>{o}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
      {notice && (
        <p role="status" className="notice">
          In the live app this opens Orders → New application, where the
          exporter uploads a letter of credit or export contract. It is not part
          of this isolated preview.
        </p>
      )}
      <Nav
        onBack={() => go(3)}
        finishLaterHref={null}
        hint={done ? "Next: add your first export order." : undefined}
        next={
          !done ? (
            <button type="button" className="button" onClick={() => go(3)}>
              Return to checks
            </button>
          ) : preview ? (
            <button
              type="button"
              className="button ob-primary"
              onClick={() => setNotice(true)}
            >
              <Upload size={16} /> Upload your first letter of credit
            </button>
          ) : (
            <>
              <Link className="button secondary" href="/profile">
                View profile
              </Link>
              <Link className="button ob-primary" href="/orders/new">
                <Upload size={16} /> Upload your first letter of credit
              </Link>
            </>
          )
        }
      />
    </>
  );
}
