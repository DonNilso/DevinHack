import { checked, db } from "@/lib/db";
import { label } from "@/lib/utils";
import { Action } from "./action";
import { recommend } from "@/app/(workspace)/orders/[id]/recommend";
import { Confirmation } from "./confirmation";
import { session } from "@/lib/db";
export async function Recommendation({
  orderId,
  canRequest,
}: {
  orderId: string;
  canRequest: boolean;
}) {
  const client = await db(),
    { role } = await session(),
    order = checked(
      await client
        .from("orders")
        .select("status,exporter_confirmed_at")
        .eq("id", orderId)
        .single(),
    );
  const row = checked(
    await client
      .from("recommendations")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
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
      {role === "exporter" && order?.status === "recommended" && (
        <Confirmation id={orderId} confirmed={!!order.exporter_confirmed_at} />
      )}
    </>
  );
}
