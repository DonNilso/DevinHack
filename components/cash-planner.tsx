"use client";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { cashChartLayout } from "@/lib/cash-chart";
import {
  FORECAST_DAYS,
  FX_USD_INR,
  STARTING_BALANCE_LAKH,
  financingOptions,
  fmtForecastDate,
  fmtLakh,
  simulateCash,
} from "@/lib/cash-model";

type FinKey = "nord" | "elb" | "disc";

export function CashPlanner({ nordApplied }: { nordApplied: boolean }) {
  const [selected, setSelected] = useState<Record<FinKey, boolean>>({
    nord: true,
    elb: false,
    disc: false,
  });
  const chartRef = useRef<HTMLDivElement>(null);
  const [mobileWidth, setMobileWidth] = useState<number>();

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const mobile = window.matchMedia("(max-width: 720px)");
    let width = 0;
    const updateLayout = () =>
      setMobileWidth(mobile.matches && width > 0 ? width : undefined);
    const observer = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width;
      updateLayout();
    });
    observer.observe(chart);
    mobile.addEventListener("change", updateLayout);
    return () => {
      observer.disconnect();
      mobile.removeEventListener("change", updateLayout);
    };
  }, []);

  const opts = financingOptions(nordApplied);
  const base = simulateCash({}, nordApplied);
  const current = simulateCash(selected, nordApplied);
  const selectedCount = Object.values(selected).filter(Boolean).length;
  const firstNegDay = current.balances.findIndex((v) => v < 0);

  // SVG chart coordinates
  const allVals = [...base.balances, ...current.balances, 0];
  const hi = Math.ceil(Math.max(...allVals) / 10) * 10;
  const lo = Math.floor(Math.min(...allVals) / 10) * 10;
  const { width: W, height: H, labelSize, dateY, dateDays, gridValues } =
    cashChartLayout(lo, hi, mobileWidth);
  const labelFill = mobileWidth ? "var(--muted)" : "var(--faint)";
  const px = 40;
  const py = 10;
  const x = (d: number) => px + (d / FORECAST_DAYS) * (W - px - 8);
  const y = (v: number) => py + ((hi - v) / Math.max(hi - lo, 1)) * (H - py * 2 - 16);
  const toPath = (arr: number[]) =>
    arr
      .map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
      .join("");

  return (
    <div className="tp-body">
      <div className="tp-titlerow">
        <div>
          <h1>Cash</h1>
          <p className="tp-lead">
            Your balance for the next 90 days, from your bank statements, Zoho
            invoices and order costs. Switch financing on and off to see what it
            does.
          </p>
        </div>
      </div>

      <div className="tp-panel">
        <div className="tp-kpis">
          <div className="tp-kpi">
            <div className="l">Today</div>
            <div className="v">{fmtLakh(STARTING_BALANCE_LAKH)}</div>
            <div className="s">{fmtForecastDate(0)}</div>
          </div>
          <div className="tp-kpi">
            <div className="l">Lowest point</div>
            <div className={`v${current.min < 0 ? " tp-neg" : ""}`}>
              {fmtLakh(current.min)}
            </div>
            <div className="s">
              {fmtForecastDate(current.minDay)}
              {selectedCount > 0 ? ` · ${fmtLakh(base.min)} without` : ""}
            </div>
          </div>
          <div className="tp-kpi">
            <div className="l">On {fmtForecastDate(FORECAST_DAYS)}</div>
            <div className="v">{fmtLakh(current.end)}</div>
            <div className="s">
              {selectedCount > 0
                ? `${fmtLakh(base.end)} without`
                : "no financing"}
            </div>
          </div>
          <div className="tp-kpi">
            <div className="l">Interest and fees</div>
            <div className="v">{fmtLakh(current.costLakh)}</div>
            <div className="s">over these 90 days</div>
          </div>
        </div>
      </div>

      {current.min < 0 ? (
        <div
          className="tp-prow"
          style={{
            border: "1px solid var(--line)",
            borderRadius: 8,
            color: "var(--red)",
          }}
        >
          <AlertTriangle size={14} />
          <span>
            You run out of cash on {fmtForecastDate(firstNegDay)}.{" "}
            {selectedCount > 0
              ? "Add more financing or move a cost."
              : "Switch on financing below."}
          </span>
        </div>
      ) : (
        <div
          className="tp-prow"
          style={{ border: "1px solid var(--line)", borderRadius: 8 }}
        >
          <span className="tp-dot" style={{ background: "var(--green)" }} />
          <span>You stay above zero for the next 90 days.</span>
        </div>
      )}

      <div className="tp-cashgrid">
        <div className="tp-panel">
          <div className="tp-chart" ref={chartRef}>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label="Projected balance over 90 days"
            >
              {gridValues.map((v) => (
                <g key={v}>
                  <line
                    x1={px}
                    x2={W - 8}
                    y1={y(v)}
                    y2={y(v)}
                    stroke={v === 0 ? "var(--red)" : "var(--line)"}
                    strokeWidth={1}
                    strokeDasharray={v === 0 ? "2 3" : undefined}
                  />
                  <text
                    x={px - 6}
                    y={y(v) + 3}
                    textAnchor="end"
                    fontSize={labelSize}
                    fill={labelFill}
                    fontFamily="var(--mono)"
                  >
                    {v}
                  </text>
                </g>
              ))}
              <path
                d={toPath(base.balances)}
                fill="none"
                stroke="var(--faint)"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
              <path
                d={toPath(current.balances)}
                fill="none"
                stroke="var(--fg)"
                strokeWidth={2}
              />
              <circle
                cx={x(current.minDay)}
                cy={y(current.min)}
                r={4}
                fill={current.min < 0 ? "var(--red)" : "var(--fg)"}
              />
              {dateDays.map((d) => (
                <text
                  key={d}
                  x={x(d)}
                  y={dateY}
                  textAnchor={
                    d === FORECAST_DAYS ? "end" : d === 0 ? "start" : "middle"
                  }
                  fontSize={labelSize}
                  fill={labelFill}
                >
                  {fmtForecastDate(d)}
                </text>
              ))}
            </svg>
          </div>
          <div className="tp-legend">
            <span>
              <i />
              With selected financing
            </span>
            <span>
              <i className="b" />
              No financing
            </span>
            <span style={{ marginLeft: "auto" }}>Balance in ₹ lakh</span>
          </div>
        </div>

        <div className="tp-panel">
          {opts.map((o) => {
            const inflow = o.flows
              .filter((f) => f.amountLakh > 0)
              .reduce((sum, f) => sum + f.amountLakh, 0);
            return (
              <label className="tp-sw" key={o.key}>
                <input
                  type="checkbox"
                  checked={selected[o.key]}
                  onChange={(e) =>
                    setSelected((prev) => ({
                      ...prev,
                      [o.key]: e.target.checked,
                    }))
                  }
                />
                <span className="tp-tog" />
                <span className="tp-grow">
                  <span style={{ fontWeight: 600, display: "block" }}>
                    {o.name}
                  </span>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {o.sub}
                  </span>
                </span>
                <span
                  className="mono"
                  style={{ fontSize: 12, color: "var(--green)" }}
                >
                  +{fmtLakh(inflow)}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="tp-sechead">
        <h2>Money in and out</h2>
        <span className="muted">{current.events.length}</span>
      </div>
      <div className="tp-panel">
        {current.events
          .reduce<Array<{ event: (typeof current.events)[number]; balance: number }>>(
            (acc, event) => {
              const prev =
                acc.length > 0 ? acc[acc.length - 1].balance : STARTING_BALANCE_LAKH;
              acc.push({ event, balance: +(prev + event.amountLakh).toFixed(2) });
              return acc;
            },
            [],
          )
          .map(({ event: e, balance }, idx) => (
            <div className="tp-prow" key={`${e.day}-${e.label}-${idx}`}>
              <span
                className="mono muted"
                style={{ width: 52, fontSize: 12, flex: "none" }}
              >
                {fmtForecastDate(e.day)}
              </span>
              <span className="tp-grow">
                {e.label}
                {e.sample && <span className="tp-sample">SAMPLE</span>}
              </span>
              <span
                className="mono"
                style={{
                  width: 90,
                  textAlign: "right",
                  color: e.amountLakh > 0 ? "var(--green)" : "var(--fg)",
                }}
              >
                {e.amountLakh > 0 ? "+" : ""}
                {fmtLakh(e.amountLakh)}
              </span>
              <span
                className="mono muted"
                style={{ width: 80, textAlign: "right", fontSize: 12 }}
              >
                {fmtLakh(balance)}
              </span>
            </div>
          ))}
      </div>

      <p className="muted" style={{ fontSize: 12, margin: 0 }}>
        Costs per order are estimates from your past Zoho bills. USD at ₹
        {FX_USD_INR}. Maison Ferrand is a sample order.
      </p>
    </div>
  );
}
