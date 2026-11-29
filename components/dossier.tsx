import Link from "next/link";
import { Action } from "./action";
import { Pack } from "./pack";
import { checked, db, type Role } from "@/lib/db";
import { advanceTo } from "@/lib/tracker";
import {
  advance,
  addDocument,
  bankQuote,
} from "@/app/(workspace)/orders/[id]/lifecycle";
import { label } from "@/lib/utils";
export async function Dossier({
  id,
  status,
  role,
}: {
  id: string;
  status: string;
  role: Role;
}) {
  const client = await db(),
    [docs, events, apps] = await Promise.all(
      ["documents", "order_events", "applications"].map((t) =>
        client
          .from(t)
          .select("*")
          .eq("order_id", id)
          .order("created_at", { ascending: false }),
      ),
    ).then((r) => r.map((v) => checked(v) ?? []));
  return (
    <>
      {role === "exporter" && status === "applied" && <Pack id={id} />}
      <section className="card stack">
        <div className="between">
          <h2>Application timeline</h2>
          <Link href={`/inbox?order=${id}`} className="text-link">
            Open thread ↗
          </Link>
        </div>
        {events.map((e) => (
          <div key={e.id} className="list-row">
            <small>{new Date(e.created_at).toLocaleString("en-IN")}</small>
            <h3>
              {label(String(e.payload?.action ?? e.to_status ?? "Event"))}
            </h3>
            <p>
              {e.from_status ?? "New"} → {e.to_status}
            </p>
          </div>
        ))}
        {!events.length && <p>No recorded events.</p>}
        {role === "exporter" &&
          advanceTo[status] &&
          apps.some((a) => a.status === "accepted") && (
            <Action run={advance} title={`Advance to ${advanceTo[status]}`}>
              <p>Demo only: records a lifecycle event; no funds move.</p>
              <input type="hidden" name="order" value={id} />
              <input type="hidden" name="from" value={status} />
            </Action>
          )}
      </section>
      <section className="card stack">
        <h2>Document vault</h2>
        {docs.map((d) => (
          <Link
            className="text-link"
            key={d.id}
            href={`/api/document/${d.id}`}
            target="_blank"
          >
            {label(d.kind)} ↗
          </Link>
        ))}
        {!docs.length && <p>No documents in private storage for this order.</p>}
        {role === "exporter" && (
          <details>
            <summary>Attach a document</summary>
            <Action run={addDocument} title="Upload PDF" secondary>
              <input type="hidden" name="order" value={id} />
              <label>
                Kind
                <select name="kind">
                  {[
                    "commercial_invoice",
                    "shipping_document",
                    "ecgc_cover",
                    "lc",
                    "contract",
                  ].map((x) => (
                    <option value={x} key={x}>
                      {label(x)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                PDF · max 3 MiB
                <input
                  required
                  type="file"
                  accept="application/pdf"
                  name="file"
                />
              </label>
            </Action>
          </details>
        )}
      </section>
      {role === "bank" &&
        apps
          .filter((a) => a.status === "sent")
          .map((a) => (
            <section className="card stack" key={a.id}>
              <h2>Issue bank quote</h2>
              <Action run={bankQuote} title="Submit quote">
                <input type="hidden" name="application" value={a.id} />
                <div className="fields">
                  {[
                    ["rate_pct", "Annual rate (%)"],
                    ["amount", `Amount (${a.currency})`],
                    ["tenor_days", "Tenor (days)"],
                    ["fees", "Total fees"],
                    ["valid_until", "Valid until"],
                  ].map(([k, n]) => (
                    <label key={k}>
                      {n}
                      <input
                        name={k}
                        required
                        type={k === "valid_until" ? "date" : "number"}
                        step={k === "tenor_days" ? 1 : "any"}
                        min="0"
                      />
                    </label>
                  ))}
                </div>
              </Action>
            </section>
          ))}
    </>
  );
}
