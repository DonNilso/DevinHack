import Link from "next/link";
import { Action } from "@/components/action";
import { checked, requireRole } from "@/lib/db";
import { displayOrder } from "@/lib/orders";
import { label } from "@/lib/utils";
import { decide } from "./actions";
export default async function Review() {
  const { client } = await requireRole("analyst");
  const rows = checked(
    await client
      .from("reviews")
      .select("*, orders!inner(*)")
      .eq("status", "pending")
      .eq("orders.status", "in_review")
      .in("orders.risk_level", ["medium", "high"])
      .order("created_at"),
  );
  return (
    <>
      <p className="eyebrow">ANALYST DESK</p>
      <h1>Review queue</h1>
      <p>Only medium- and high-risk packs awaiting a decision.</p>
      {!rows?.length && (
        <div className="card">No flagged packs are waiting.</div>
      )}
      {rows?.map((r) => {
        const o = r.orders;
        return (
          <article className="card stack" key={r.id}>
            <div className="between">
              <Link className="text-link mono" href={`/orders/${o.id}`}>
                {displayOrder(o)}
              </Link>
              <span className="pill amber">{o.risk_level} risk</span>
            </div>
            <h2>{o.buyer_name}</h2>
            <ul>
              {[
                ...new Set<string>(
                  [...(o.risk_flags ?? []), ...(o.discrepancies ?? [])].map(
                    (x) => (typeof x === "string" ? x : JSON.stringify(x)),
                  ),
                ),
              ].map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <Action run={decide} title="Save review decision">
              <input name="review" type="hidden" value={r.id} />
              <details>
                <summary>Edit extracted fields</summary>
                <div className="fields">
                  {[
                    "beneficiary_name",
                    "beneficiary_address",
                    "iec_in_47a",
                    "hs_code",
                    "goods",
                  ].map((k) => (
                    <label key={k}>
                      {label(k)}
                      <input
                        name={k}
                        defaultValue={o.extracted_fields?.[k] ?? ""}
                      />
                    </label>
                  ))}
                </div>
              </details>
              <label>
                Decision
                <select name="decision">
                  <option value="approved">Approve as submitted</option>
                  <option value="edited">Approve with edits</option>
                  <option value="returned">Return to exporter</option>
                </select>
              </label>
              <label>
                Analyst notes
                <textarea name="notes" maxLength={3000} />
              </label>
            </Action>
          </article>
        );
      })}
    </>
  );
}
