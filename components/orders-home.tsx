"use client";
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, Mail, Plus } from "lucide-react";
import {
  SAMPLE_IN_PROGRESS_ORDER,
  SAMPLE_REPAID_SUMMARY,
  STARTING_BALANCE_LAKH,
  fmtForecastDate,
  fmtLakh,
  simulateCash,
} from "@/lib/cash-model";

export interface ReadyOrderRow {
  id: string;
  buyerName: string;
  docBadge: string;
  subtitle: string;
  borrowLabel: string;
  rateSub: string;
  problems: Array<{ title: string; detail: string }>;
  isRisky: boolean;
  canApply: boolean;
  nextStep: string;
}

export interface ProgressOrderRow {
  id: string;
  buyerName: string;
  subtitle: string;
  amountLabel: string;
  stepIndex: number; // 0..4
  expect: string;
  sample?: boolean;
}

const PROGRESS_STEPS = [
  "Applied",
  "Quoted",
  "Funded",
  "Shipped",
  "Buyer paid",
];

export function OrdersHome({
  limitLakh,
  usedLakh,
  score,
  readyOrders,
  inProgressOrders,
  primaryApplyOrderId,
  riskyOrderId,
}: {
  limitLakh: number;
  usedLakh: number;
  score: number | null;
  readyOrders: ReadyOrderRow[];
  inProgressOrders: ProgressOrderRow[];
  primaryApplyOrderId: string | null;
  riskyOrderId: string | null;
}) {
  const [tab, setTab] = useState<"ready" | "prog">("ready");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  const allProgress = [...inProgressOrders, SAMPLE_IN_PROGRESS_ORDER];
  const usedPct = Math.min(100, Math.round((usedLakh / Math.max(limitLakh, 1)) * 100));

  const baseCash = simulateCash({});
  const withNordCash = simulateCash({ nord: true });

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  }

  function toggleProblems(id: string) {
    setTab("ready");
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function copyAmendment(order: ReadyOrderRow) {
    const body = [
      `Dear ${order.buyerName},`,
      "Please arrange an LC amendment for the following items before shipment:",
      ...order.problems.map((p, i) => `${i + 1}. ${p.title}: ${p.detail}`),
    ].join("\n");
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(body).catch(() => {});
    }
    showToast(`Amendment request copied for ${order.buyerName.split(" ")[0]}`);
  }

  return (
    <div className="tp-body">
      <div className="tp-titlerow">
        <div>
          <h1>Orders</h1>
          <p className="tp-lead">
            Upload or forward an LC, sales contract or purchase order. We check
            it and tell you what you can borrow against it.
          </p>
        </div>
      </div>

      <div className="tp-limit">
        <span>
          <span className="muted" style={{ fontSize: 12, display: "block" }}>
            Packing credit limit
          </span>
          <span className="mono" style={{ fontSize: 18, fontWeight: 500 }}>
            ₹{limitLakh}L
          </span>
        </span>
        <div className="bar">
          <i style={{ width: `${usedPct}%` }} />
        </div>
        <span className="mono" style={{ fontSize: 12 }}>
          ₹{usedLakh.toFixed(1)}L used or requested
        </span>
        <span className="muted" style={{ fontSize: 12 }}>
          Score {score ?? "—"} ·{" "}
          <Link href="/profile" style={{ textDecoration: "underline" }}>
            profile
          </Link>
        </span>
      </div>

      <div className="tp-panel">
        <div className="tp-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ready"}
            onClick={() => setTab("ready")}
          >
            Ready to finance
            <span className="cnt">{readyOrders.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "prog"}
            onClick={() => setTab("prog")}
          >
            In progress
            <span className="cnt">{allProgress.length}</span>
          </button>
        </div>

        {tab === "ready" ? (
          readyOrders.length > 0 ? (
            readyOrders.map((o) => {
              const isOpen = Boolean(expanded[o.id]);
              return (
                <div className="tp-order" key={o.id}>
                  <div className="tp-doc">
                    <span>{o.docBadge}</span>
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>
                      {o.buyerName}
                    </div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {o.subtitle}
                    </div>
                  </div>
                  <div className="hide-md">
                    <div
                      className={`mono${o.isRisky ? " faint" : ""}`}
                      style={{
                        fontSize: 15,
                        fontWeight: o.isRisky ? 400 : 500,
                      }}
                    >
                      {o.borrowLabel}
                    </div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {o.rateSub}
                    </div>
                  </div>
                  <div className="hide-md">
                    {o.isRisky ? (
                      <span
                        style={{
                          color: "var(--red)",
                          display: "inline-flex",
                          gap: 5,
                          alignItems: "center",
                          fontSize: 12,
                          fontWeight: 500,
                        }}
                      >
                        <AlertTriangle size={13} />
                        {o.problems.length} problem
                        {o.problems.length === 1 ? "" : "s"} in the LC
                      </span>
                    ) : (
                      <span className="tp-ok">
                        <Check size={13} />
                        {o.canApply ? "Ready to finance" : "Recommendation ready"}
                      </span>
                    )}
                    <div
                      className="muted"
                      style={{ fontSize: 12, marginTop: 2 }}
                    >
                      {o.nextStep}
                    </div>
                  </div>
                  {o.isRisky ? (
                    <button
                      type="button"
                      className="tp-btn"
                      onClick={() => toggleProblems(o.id)}
                    >
                      {isOpen ? "Hide" : "See problems"}
                    </button>
                  ) : o.canApply ? (
                    <Link
                      className="tp-btn primary"
                      href={`/orders/${o.id}/apply`}
                    >
                      Finance this <ArrowRight size={15} />
                    </Link>
                  ) : (
                    <Link className="tp-btn" href={`/orders/${o.id}`}>
                      View options <ArrowRight size={15} />
                    </Link>
                  )}

                  {o.isRisky && isOpen && (
                    <div className="tp-issues">
                      {o.problems.map((p) => (
                        <div key={p.title}>
                          <b>{p.title}.</b> {p.detail}
                        </div>
                      ))}
                      <div style={{ marginTop: 4 }}>
                        <button
                          type="button"
                          className="tp-btn"
                          onClick={() => copyAmendment(o)}
                        >
                          Copy amendment request for buyer
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="tp-prow muted" style={{ borderBottom: 0 }}>
              Nothing waiting. Forward a new LC or contract below.
            </div>
          )
        ) : (
          <>
            {allProgress.map((p) => (
              <div className="tp-pg" key={p.id}>
                <div className="tp-pgh">
                  <div>
                    <span style={{ fontWeight: 600, fontSize: 15 }}>
                      {p.buyerName}
                    </span>
                    {p.sample && <span className="tp-sample">SAMPLE</span>}
                    <div className="muted" style={{ fontSize: 12 }}>
                      {p.subtitle}
                    </div>
                  </div>
                  <span className="mono" style={{ fontWeight: 500 }}>
                    {p.amountLabel}
                  </span>
                </div>
                <div className="tp-steps5">
                  {PROGRESS_STEPS.map((label, i) => (
                    <div
                      key={label}
                      className={
                        i < p.stepIndex ? "d" : i === p.stepIndex ? "c" : ""
                      }
                    >
                      <i />
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
                <div className="muted" style={{ fontSize: 13 }}>
                  {p.expect}
                </div>
              </div>
            ))}
            <div
              className="tp-prow muted"
              style={{
                fontSize: 12,
                background: "var(--softer)",
                borderBottom: 0,
              }}
            >
              {SAMPLE_REPAID_SUMMARY.text}
              <span className="tp-sample">SAMPLE</span>
            </div>
          </>
        )}

        <div
          className="tp-prow"
          style={{ borderBottom: 0, background: "var(--softer)" }}
        >
          <Link className="tp-btn" href="/orders/new">
            <Plus size={14} />
            Make a new order
          </Link>
          <span className="muted" style={{ fontSize: 12 }}>
            Upload an LC, sales contract or purchase order
          </span>
        </div>
      </div>

      <div className="tp-sechead">
        <h2>Cash</h2>
        <Link
          href="/cash"
          className="muted"
          style={{
            marginLeft: "auto",
            fontSize: 12,
            textDecoration: "underline",
          }}
        >
          Plan financing
        </Link>
      </div>
      <div className="tp-panel">
        <div className="tp-kpis">
          <div className="tp-kpi">
            <div className="l">In your account today</div>
            <div className="v">{fmtLakh(STARTING_BALANCE_LAKH)}</div>
            <div className="s">HDFC + Bandhan, via Account Aggregator</div>
          </div>
          <div className="tp-kpi">
            <div className="l">Lowest point, no financing</div>
            <div className={`v${baseCash.min < 0 ? " tp-neg" : ""}`}>
              {fmtLakh(baseCash.min)}
            </div>
            <div className="s">on {fmtForecastDate(baseCash.minDay)}</div>
          </div>
          <div className="tp-kpi">
            <div className="l">Lowest point with Nordhafen PCFC</div>
            <div className={`v${withNordCash.min < 0 ? " tp-neg" : ""}`}>
              {fmtLakh(withNordCash.min)}
            </div>
            <div className="s">on {fmtForecastDate(withNordCash.minDay)}</div>
          </div>
          <div className="tp-kpi" style={{ display: "flex", alignItems: "center" }}>
            <Link className="tp-btn" href="/cash">
              Try other financing <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </div>

      <div className="tp-sechead">
        <h2>Free up working capital</h2>
        <span className="muted">From your bank, GST and Zoho data</span>
      </div>
      <div className="tp-panel tp-recs">
        <div className="tp-rec">
          <span className="n">1</span>
          <b>Turn open invoices into cash</b>
          <span className="imp">₹74L waiting</span>
          <p>
            You wait 68 days to get paid, longer than most knitwear exporters.
            Discount open-account invoices with Bandhan after shipment, or ask
            repeat buyers for LCs.
          </p>
          <Link
            href="/cash"
            className="tp-btn"
            style={{ alignSelf: "flex-start" }}
          >
            See open invoices
          </Link>
        </div>
        <div className="tp-rec">
          <span className="n">2</span>
          <b>Fix the Elbtor LC before you ship</b>
          <span className="imp">USD 51,300 locked</span>
          <p>
            As written, a bank will refuse to finance it and may reject your
            documents at presentation. One amendment unlocks the PCFC and
            protects the USD 68,400 payment.
          </p>
          <button
            type="button"
            className="tp-btn"
            style={{ alignSelf: "flex-start" }}
            onClick={() =>
              riskyOrderId
                ? toggleProblems(riskyOrderId)
                : showToast("No flagged LCs right now")
            }
          >
            Send amendment request
          </button>
        </div>
        <div className="tp-rec">
          <span className="n">3</span>
          <b>Borrow in dollars on dollar orders</b>
          <span className="imp">≈ ₹31,000 saved</span>
          <p>
            PCFC costs 6.4% against 8.9% for rupee packing credit. On
            Nordhafen&apos;s USD 45,900 for 120 days that saves about USD 380,
            and the loan is repaid by the USD receivable with no FX risk.
          </p>
          <Link
            href={
              primaryApplyOrderId
                ? `/orders/${primaryApplyOrderId}/apply`
                : "/orders/new"
            }
            className="tp-btn"
            style={{ alignSelf: "flex-start" }}
          >
            {primaryApplyOrderId ? "Apply for PCFC" : "Start a new order"}
          </Link>
        </div>
      </div>

      <Link href="/orders/new" className="tp-drop">
        <span className="muted">
          <Mail size={20} strokeWidth={1.6} />
        </span>
        <span className="tp-grow">
          <span style={{ fontWeight: 600, display: "block" }}>
            Forward documents to orders@sundaram.tradepassport.dev
          </span>
          <span className="muted" style={{ fontSize: 12 }}>
            Or drop a PDF here. We read it in under a minute.
          </span>
        </span>
        <span className="tp-kinds">
          <span className="tp-tag">Letter of credit</span>
          <span className="tp-tag">Sales contract</span>
          <span className="tp-tag">Purchase order</span>
        </span>
      </Link>

      {toast && <div className="tp-toast">{toast}</div>}
    </div>
  );
}
