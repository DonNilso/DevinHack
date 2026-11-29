import { notFound } from "next/navigation";
import { Action } from "@/components/action";
import { session, checked, myExporter } from "@/lib/db";
import { displayOrder } from "@/lib/orders";
import { screenParties } from "../new/actions";
import { label } from "@/lib/utils";
import { Recommendation } from "@/components/recommendation";
import { Dossier } from "@/components/dossier";
export default async function Order({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { client, role }] = await Promise.all([params, session()]);
  const [
    orderRes,
    screeningsRes,
    recRes,
    docsRes,
    eventsRes,
    appsRes,
    exp,
  ] = await Promise.all([
    client.from("orders").select("*").eq("id", id).maybeSingle(),
    client
      .from("screenings")
      .select("*")
      .eq("order_id", id)
      .order("checked_at", { ascending: false }),
    client
      .from("recommendations")
      .select("*")
      .eq("order_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    client
      .from("documents")
      .select("*")
      .eq("order_id", id)
      .order("created_at", { ascending: false }),
    client
      .from("order_events")
      .select("*")
      .eq("order_id", id)
      .order("created_at", { ascending: false }),
    client
      .from("applications")
      .select("*")
      .eq("order_id", id)
      .order("created_at", { ascending: false }),
    role === "exporter" ? myExporter() : null,
  ]);
  const o = checked(orderRes);
  if (!o) notFound();
  const screenings = checked(screeningsRes) ?? [],
    recommendation = checked(recRes),
    docs = checked(docsRes) ?? [],
    events = checked(eventsRes) ?? [],
    apps = checked(appsRes) ?? [];
  return (
    <>
      <p className="eyebrow">ORDER DOSSIER</p>
      <h1>{displayOrder(o)}</h1>
      <span className="pill blue">{label(o.status)}</span>
      <section className="card stack">
        <h2>Letter of credit</h2>
        <p>
          {o.buyer_name} · {o.currency} {o.amount}
        </p>
        <details>
          <summary>Extracted fields and discrepancies</summary>
          <pre>
            {JSON.stringify(
              {
                fields: o.extracted_fields,
                confidence: o.extraction_confidence,
                discrepancies: o.discrepancies,
              },
              null,
              2,
            )}
          </pre>
        </details>
      </section>
      <section className="card stack">
        <h2>Counterparty checks</h2>
        {screenings.map((s) => (
          <p key={s.id}>
            {s.subject_name}: {label(s.result)}
          </p>
        ))}
        {role === "exporter" && o.status === "uploaded" && (
          <Action run={screenParties} title="Screen counterparties">
            <input type="hidden" name="order" value={id} />
          </Action>
        )}
      </section>
      <Recommendation
        orderId={id}
        role={role}
        orderStatus={o.status}
        exporterConfirmed={!!o.exporter_confirmed_at}
        recommendation={recommendation}
        latestApp={apps[0] ?? null}
        exporter={exp}
        canRequest={role === "exporter" && o.status === "uploaded"}
      />
      <Dossier
        id={id}
        role={role}
        status={o.status}
        docs={docs}
        events={events}
        apps={apps}
        exporter={exp}
      />
    </>
  );
}
