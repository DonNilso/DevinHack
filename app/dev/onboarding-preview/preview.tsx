"use client";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Result } from "@/components/action";
import { OnboardingFlow } from "@/components/onboarding/flow";
import type { Exporter, SourceKind } from "@/components/onboarding/types";
import { identityChecks, identityFields, renewedKyc } from "@/lib/identity";

// Fictional specimen business (see fixtures/specimen-profile.json).
const seeded: Exporter = {
  legal_name: "Sundaram Knitwear Exports Private Limited",
  address: "14/2 Avinashi Road, Tiruppur 641603, Tamil Nadu, India",
  pan: "AAKCS4821R",
  gstin: "33AAKCS4821R1Z5",
  iec_code: "AAKCS4821R",
  udyam_number: "UDYAM-TN-31-0047815",
  kyc_status: "pending",
  sanctions_status: "not_screened",
};
const summaries: Record<SourceKind, [string, Record<string, unknown>]> = {
  account_aggregator: [
    "Sample AA",
    {
      months_covered: 12,
      average_monthly_inflow_inr: 4850000,
      average_balance_inr: 1240000,
      bounced_payments: 0,
      // Lets the real KYC rule run: a source must independently hold the identity.
      identity: seeded,
    },
  ],
  gst: [
    "Sample GSTN",
    {
      annual_turnover_inr: 61200000,
      export_turnover_inr: 44800000,
      returns_filed_on_time: "12 of 12",
    },
  ],
  accounting: [
    "Sample Books",
    {
      receivables_inr: 9300000,
      payables_inr: 4100000,
      average_collection_days: 52,
    },
  ],
};
type Scenario = {
  profile: "existing" | "new";
  gst: "ok" | "fail";
  screening: "clear" | "match" | "error";
};
const defaults: Scenario = {
  profile: "existing",
  gst: "ok",
  screening: "clear",
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const key = "tradepassport-onboarding-preview";

export function Preview({ step }: { step: number }) {
  const router = useRouter(),
    path = usePathname(),
    [scenario, setScenario] = useState(defaults),
    [exporter, setExporter] = useState<Exporter | null>(seeded),
    [run, setRun] = useState(0),
    [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(key) ?? "null");
      if (stored) {
        setScenario(stored.scenario);
        setExporter(stored.exporter);
      }
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded)
      sessionStorage.setItem(key, JSON.stringify({ scenario, exporter }));
  }, [scenario, exporter, loaded]);
  // Client-side stand-ins that mirror the messages of the real server actions.
  const actions = useMemo(
    () => ({
      async identity(_: Result, data: FormData): Promise<Result> {
        await wait(700);
        const entered = Object.fromEntries(
          Object.keys(identityFields).map((k) => [
            k,
            String(data.get(k) ?? ""),
          ]),
        );
        if (!exporter)
          setExporter({
            ...entered,
            kyc_status: "pending",
            sanctions_status: "not_screened",
          });
        else {
          const bad = Object.entries(identityChecks(exporter, entered))
            .filter(([, v]) => v === "mismatch")
            .map(([k]) => k);
          if (bad.length)
            return {
              error: `Mismatch: ${bad.join(", ")}. Correct the entry or contact your analyst; reference data was not overwritten.`,
            };
        }
        router.push(`${path}?step=2`);
        return {};
      },
      async connect(_: Result, data: FormData): Promise<Result> {
        await wait(1100 + Math.random() * 900);
        const kind = String(data.get("kind")) as SourceKind;
        if (kind === "gst" && scenario.gst === "fail")
          return {
            error:
              "No seeded source summary is available. No connection was reported.",
          };
        const [provider, summary] = summaries[kind];
        return {
          notice: `Seeded ${provider} summary loaded: ${JSON.stringify(summary)}`,
        };
      },
      async verify(_: Result, data: FormData): Promise<Result> {
        await wait(2600);
        if (scenario.screening === "error")
          return { error: "OpenSanctions check failed (503)." };
        if (scenario.screening === "match") {
          setExporter((e) => ({ ...e, sanctions_status: "potential_match" }));
          return {
            error:
              "Potential sanctions match. Screening recorded; no new limit was issued.",
          };
        }
        setExporter((e) => ({
          ...e,
          ...renewedKyc(
            e ?? {},
            Object.values(summaries).map(([, summary]) => summary),
          ),
          sanctions_status: "clear",
          credit_score: 742,
          credit_limit: 12500000,
          limit_used: 0,
          score_explanation: {
            risk_rating: "low",
            reasons: [
              "Steady monthly inflows across the last 12 months",
              "GST returns filed on time",
              "Receivables collected in about 52 days",
            ],
            missing_data: ["Audited financial statements"],
            owners: String(data.get("owners") ?? ""),
          },
        }));
        router.push(`${path}?step=4`);
        return {};
      },
    }),
    [exporter, scenario, router, path],
  );
  function reset(next = scenario) {
    sessionStorage.removeItem(key);
    sessionStorage.removeItem(`${key}-flow`);
    setScenario(next);
    setExporter(next.profile === "existing" ? seeded : null);
    setRun((n) => n + 1);
    router.push(path);
  }
  const choice = <K extends keyof Scenario>(
    name: K,
    title: string,
    options: [Scenario[K], string][],
    restart = false,
  ) => (
    <label>
      {title}
      <select
        value={scenario[name]}
        onChange={(e) => {
          const next = { ...scenario, [name]: e.target.value as Scenario[K] };
          if (restart) reset(next);
          else setScenario(next);
        }}
      >
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <OnboardingFlow
        key={run}
        step={exporter ? step : Math.min(1, step)}
        exporter={exporter}
        actions={actions}
        storageKey={`${key}-flow`}
        preview
      />
      <details className="ob-controls">
        <summary>
          <SlidersHorizontal size={15} aria-hidden /> Preview scenarios
        </summary>
        <div className="stack">
          <p>Choose which outcome the synthetic services return.</p>
          {choice(
            "profile",
            "Business",
            [
              ["existing", "Existing exporter profile"],
              ["new", "New exporter, nothing on record"],
            ],
            true,
          )}
          {choice("gst", "GST connection", [
            ["ok", "Succeeds"],
            ["fail", "Fails"],
          ])}
          {choice("screening", "Checks outcome", [
            ["clear", "Clear, assessment issued"],
            ["match", "Possible sanctions match"],
            ["error", "Service unavailable"],
          ])}
          <button
            type="button"
            className="button secondary"
            onClick={() => reset()}
          >
            <RotateCcw size={15} /> Restart preview
          </button>
        </div>
      </details>
    </>
  );
}
