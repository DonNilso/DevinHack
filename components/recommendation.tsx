import { type Role } from "@/lib/db";
import { label } from "@/lib/utils";
import { Action } from "./action";
import { recommend } from "@/app/(workspace)/orders/[id]/recommend";
import { Confirmation } from "./confirmation";
type Row = Record<string, any>;
export function Recommendation({
  orderId,
  role,
  orderStatus,
  exporterConfirmed,
  recommendation: row,
  latestApp,
  exporter,
  canRequest,
}: {
  orderId: string;
  role: Role;
  orderStatus: string;
  exporterConfirmed: boolean;
  recommendation: Row | null;
  latestApp: Row | null;
  exporter: Row | null;
  canRequest: boolean;
}) {
  return (
    <>
      <section className="card stack">
        <p className="eyebrow">FINANCING AGENT</p>
        <h2>
          {row ? label(row.recommended_product) : "Compare financing options"}
        </h2>
        {row ? (
          <>
            <p>{row.rationale}</p>
            <span>
              Risk: {row.risk_level} · {(row.risk_flags ?? []).join(" · ")}
            </span>
            {Array.isArray(row.options) && (
              <div className="grid">
                {row.options.map((o: Record<string, unknown>, i: number) => (
                  <div className="card" key={i}>
                    <h3>{label(String(o.product ?? o.name ?? "Option"))}</h3>
                    <p>
                      {String(o.estimated_rate_pct ?? "—")}% indicative ·{" "}
                      {String(o.currency ?? "")} {String(o.amount ?? "—")}
                    </p>
                    <p>
                      {String(o.speed ?? "")} · {String(o.suitability ?? "")}
                    </p>
                  </div>
                ))}
              </div>
            )}
            <details>
              <summary>Document checklist</summary>
              <pre>{JSON.stringify(row.checklist, null, 2)}</pre>
            </details>
          </>
        ) : canRequest ? (
          <Action run={recommend} title="Compare options">
            <input type="hidden" name="order" value={orderId} />
          </Action>
        ) : (
          <p>No recommendation yet.</p>
        )}
      </section>
      {role === "exporter" && orderStatus === "recommended" && (
        <Confirmation
          id={orderId}
          confirmed={exporterConfirmed}
          latestApp={latestApp}
          exporter={exporter}
        />
      )}
    </>
  );
}
