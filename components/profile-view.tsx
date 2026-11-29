"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  Landmark,
  ReceiptText,
} from "lucide-react";

type SourceKey = "account_aggregator" | "gst" | "accounting";

export interface ProfileSource {
  kind: SourceKey;
  provider: string;
  status: string;
  summary: Record<string, unknown> | null;
}

export interface ProfileExporter {
  legal_name: string;
  trade_name?: string | null;
  city?: string | null;
  state?: string | null;
  iec_code?: string | null;
  gstin?: string | null;
  udyam_number?: string | null;
  kyc_status?: string | null;
  sanctions_status?: string | null;
  credit_score?: number | null;
  credit_limit?: number | null;
  score_explanation?: {
    summary?: string;
    limit_basis?: string;
    drivers?: Array<{ factor: string; detail: string; impact: string }>;
    reasons?: string[];
  } | null;
}

function fmtInrLakh(n: unknown): string {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return "—";
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(1)} Cr`;
  return `₹${(v / 1e5).toFixed(v % 1e5 === 0 ? 0 : 1)}L`;
}

export function ProfileView({
  exporter,
  sources,
  initialStartFresh = false,
}: {
  exporter: ProfileExporter;
  sources: ProfileSource[];
  initialStartFresh?: boolean;
}) {
  const byKind = Object.fromEntries(sources.map((s) => [s.kind, s])) as Partial<
    Record<SourceKey, ProfileSource>
  >;
  const initialConnected: Record<SourceKey, boolean> = {
    account_aggregator:
      !initialStartFresh && byKind.account_aggregator?.status === "connected",
    gst: !initialStartFresh && byKind.gst?.status === "connected",
    accounting: !initialStartFresh && byKind.accounting?.status === "connected",
  };
  const [connected, setConnected] = useState(initialConnected);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const aa = byKind.account_aggregator?.summary ?? null;
  const gst = byKind.gst?.summary ?? null;
  const zoho = byKind.accounting?.summary ?? null;

  const sourceList: Array<{
    key: SourceKey;
    name: string;
    via: string;
    facts: string;
    available: boolean;
    Icon: typeof Landmark;
  }> = [
    {
      key: "account_aggregator",
      name: "Bank statements",
      via: "Account Aggregator · Setu sandbox",
      facts:
        aa && aa.months != null
          ? `${aa.months} months · ${aa.accounts ?? 1} account`
          : "Connected",
      available: Boolean(byKind.account_aggregator && aa),
      Icon: Landmark,
    },
    {
      key: "gst",
      name: "GST returns",
      via: `GSTN · GSTIN ${exporter.gstin ?? gst?.gstin ?? "—"}`,
      facts:
        gst && gst.filings_total != null
          ? `${gst.filings_total} filings`
          : "Connected",
      available: Boolean(byKind.gst && gst),
      Icon: ReceiptText,
    },
    {
      key: "accounting",
      name: "Accounting",
      via: "Zoho Books sandbox",
      facts:
        zoho && (zoho.invoices_12m ?? zoho.invoice_count) != null
          ? `${zoho.invoices_12m ?? zoho.invoice_count} invoices in 12 months`
          : "Connected",
      available: Boolean(byKind.accounting && zoho),
      Icon: BookOpen,
    },
  ];

  const connectedCount = Object.values(connected).filter(Boolean).length;
  const allConnected = connectedCount === 3;

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  }

  function handleConnect(target: SourceKey | "all") {
    const keys: SourceKey[] = (
      target === "all"
        ? (["account_aggregator", "gst", "accounting"] as SourceKey[])
        : [target]
    ).filter((k) => !connected[k]);
    const availableKeys = keys.filter(
      (k) => sourceList.find((s) => s.key === k)?.available,
    );
    if (availableKeys.length === 0) {
      showToast("Source data not available yet");
      return;
    }
    setConnecting(target);
    setTimeout(() => {
      setConnected((prev) => {
        const next = { ...prev };
        for (const k of availableKeys) next[k] = true;
        if (
          Object.values(next).every(Boolean) &&
          exporter.credit_limit != null
        ) {
          showToast(
            `Limit ready: ${fmtInrLakh(exporter.credit_limit)} at score ${exporter.credit_score ?? "—"}`,
          );
        }
        return next;
      });
      setConnecting(null);
    }, 550);
  }

  const location =
    [exporter.city, exporter.state].filter(Boolean).join(", ") || "—";
  const sanctionsClear = exporter.sanctions_status === "clear";
  const drivers: Array<{ factor: string; detail: string; impact: string }> =
    exporter.score_explanation?.drivers &&
    exporter.score_explanation.drivers.length > 0
      ? exporter.score_explanation.drivers
      : (exporter.score_explanation?.reasons ?? []).map((r, i) => ({
          factor: `Factor ${i + 1}`,
          detail: r,
          impact: "•",
        }));

  const factItems: Array<{
    k: string;
    v: string;
    s: string;
    src: SourceKey;
  }> = [
    {
      k: "Avg monthly inflow",
      v: aa ? fmtInrLakh(aa.avg_monthly_inflow_inr) : "—",
      s:
        aa && aa.bounced_cheques != null
          ? `${aa.bounced_cheques} bounced payments`
          : "Unavailable",
      src: "account_aggregator",
    },
    {
      k: "Export turnover",
      v: gst ? fmtInrLakh(gst.export_turnover_12m_inr) : "—",
      s:
        gst?.export_turnover_12m_inr != null ? "last 12 months" : "Unavailable",
      src: "gst",
    },
    {
      k: "Existing EMIs",
      v: aa ? fmtInrLakh(aa.existing_emi_inr) : "—",
      s: aa?.existing_emi_inr != null ? "per month" : "Unavailable",
      src: "account_aggregator",
    },
    {
      k: "GST filed on time",
      v:
        gst && gst.filings_on_time != null && gst.filings_total != null
          ? `${gst.filings_on_time} / ${gst.filings_total}`
          : "—",
      s: gst?.filings_total != null ? "GSTR-3B" : "Unavailable",
      src: "gst",
    },
    {
      k: "Days to get paid",
      v:
        zoho && (zoho.dso_days ?? zoho.avg_dso_days) != null
          ? String(zoho.dso_days ?? zoho.avg_dso_days)
          : "—",
      s:
        zoho && (zoho.dso_days ?? zoho.avg_dso_days) != null
          ? "average DSO"
          : "Unavailable",
      src: "accounting",
    },
    {
      k: "Open receivables",
      v: zoho ? fmtInrLakh(zoho.open_receivables_inr) : "—",
      s:
        zoho && (zoho.invoices_12m ?? zoho.invoice_count) != null
          ? `${zoho.invoices_12m ?? zoho.invoice_count} invoices, 12 months`
          : "Unavailable",
      src: "accounting",
    },
  ];

  return (
    <div className="tp-body">
      <div className="tp-titlerow">
        <div>
          <h1>Set up your profile</h1>
          <p className="tp-lead">
            We read your trade history once, so every application after this
            fills itself in.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Link className="tp-btn" href="/onboard?step=1">
            Edit onboarding
          </Link>
          {allConnected && (
            <Link className="tp-btn primary lg" href="/">
              See orders you can finance <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </div>

      <div className="tp-steps">
        <div className="done">Company verified</div>
        <div className={allConnected ? "done" : "cur"}>Connect sources</div>
        <div className={allConnected ? "done" : ""}>Credit limit</div>
      </div>

      <div className="tp-two">
        <div className="tp-col">
          <div className="tp-panel">
            <div className="tp-ph">
              <b>Company</b>
              <span className="tp-ok">
                <Check size={13} />
                {exporter.kyc_status === "verified"
                  ? "Verified with DGFT and GSTN"
                  : "Verification pending"}
              </span>
            </div>
            <div className="tp-idgrid">
              <div>
                <span className="k">Legal name</span>
                <span>{exporter.legal_name}</span>
              </div>
              <div>
                <span className="k">Location</span>
                <span>{location}</span>
              </div>
              <div>
                <span className="k">IEC</span>
                <span className="mono">{exporter.iec_code ?? "—"}</span>
              </div>
              <div>
                <span className="k">GSTIN</span>
                <span className="mono">{exporter.gstin ?? "—"}</span>
              </div>
              <div>
                <span className="k">Udyam (MSME)</span>
                <span className="mono">{exporter.udyam_number ?? "—"}</span>
              </div>
              <div>
                <span className="k">Sanctions screening</span>
                <span
                  style={{
                    color: sanctionsClear ? "var(--green)" : "var(--red)",
                  }}
                >
                  {sanctionsClear
                    ? "Clear"
                    : (exporter.sanctions_status ?? "Not run")}
                </span>
              </div>
            </div>
          </div>

          <div className="tp-panel">
            <div className="tp-ph">
              <b>Your sources</b>
              <span>{connectedCount} of 3 connected</span>
            </div>
            {sourceList.map(({ key, name, via, facts, Icon }) => (
              <div className="tp-prow" key={key}>
                <span className="tp-src-logo">
                  <Icon size={18} strokeWidth={1.6} />
                </span>
                <span className="tp-grow">
                  <span style={{ display: "block", fontWeight: 600 }}>
                    {name}
                  </span>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {via}
                  </span>
                </span>
                {connected[key] ? (
                  <span className="tp-ok">
                    <Check size={13} />
                    {facts}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="tp-btn"
                    disabled={connecting !== null}
                    onClick={() => handleConnect(key)}
                  >
                    {connecting === key || connecting === "all"
                      ? "Connecting…"
                      : "Connect"}
                  </button>
                )}
              </div>
            ))}
            {!allConnected && (
              <div className="tp-prow" style={{ background: "var(--softer)" }}>
                <span className="muted tp-grow" style={{ fontSize: 12 }}>
                  Read-only access. You can revoke it at any time.
                </span>
                <button
                  type="button"
                  className="tp-btn primary"
                  disabled={connecting !== null}
                  onClick={() => handleConnect("all")}
                >
                  {connecting === "all" ? "Connecting…" : "Connect all"}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="tp-col">
          <div className="tp-panel">
            <div className="tp-ph">
              <b>Your trade history</b>
              <span>Last 24 months</span>
            </div>
            <div className="tp-facts">
              {factItems.map((f) => (
                <div key={f.k}>
                  <span className="k">{f.k}</span>
                  <span className="v">
                    {connected[f.src] ? f.v : <span className="faint">—</span>}
                  </span>
                  <span className="s">
                    {connected[f.src] ? f.s : "Connect to load"}
                  </span>
                </div>
              ))}
            </div>
            {allConnected && exporter.score_explanation?.summary && (
              <div className="tp-prow">
                <span className="muted" style={{ fontSize: 12 }}>
                  {exporter.score_explanation.summary}
                </span>
              </div>
            )}
          </div>

          <div className="tp-panel">
            <div className="tp-ph">
              <b>Packing credit limit</b>
              <span>Indicative, not a bank sanction</span>
            </div>
            {allConnected ? (
              <>
                <div className="tp-result">
                  <div>
                    <div className="big">
                      {fmtInrLakh(exporter.credit_limit)}
                    </div>
                    <div
                      className="muted"
                      style={{ fontSize: 12, marginTop: 6 }}
                    >
                      {exporter.score_explanation?.limit_basis ??
                        "25% of 12-month export turnover, capped"}
                    </div>
                  </div>
                  <div
                    style={{
                      borderLeft: "1px solid var(--line)",
                      paddingLeft: 24,
                    }}
                  >
                    <div className="big">{exporter.credit_score ?? "—"}</div>
                    <div
                      className="muted"
                      style={{ fontSize: 12, marginTop: 6 }}
                    >
                      Cash-flow score
                    </div>
                  </div>
                </div>
                {drivers.map((d) => {
                  const pos = d.impact === "+";
                  const neg = d.impact === "-" || d.impact === "−";
                  return (
                    <div className="tp-prow" key={d.factor}>
                      <span
                        className="mono"
                        style={{
                          width: 12,
                          color: pos
                            ? "var(--green)"
                            : neg
                              ? "var(--red)"
                              : "var(--muted)",
                        }}
                      >
                        {pos ? "+" : neg ? "−" : "•"}
                      </span>
                      <span style={{ width: 140, fontWeight: 500 }}>
                        {d.factor}
                      </span>
                      <span className="muted tp-grow" style={{ fontSize: 12 }}>
                        {d.detail}
                      </span>
                    </div>
                  );
                })}
              </>
            ) : (
              <div className="tp-empty">
                Connect all three sources to see your limit.
              </div>
            )}
          </div>
        </div>
      </div>

      {toast && <div className="tp-toast">{toast}</div>}
    </div>
  );
}
