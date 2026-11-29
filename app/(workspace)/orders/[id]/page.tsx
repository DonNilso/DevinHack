import { notFound } from "next/navigation";
import { Action } from "@/components/action";
import { session } from "@/lib/db";
import { getOrderDossierData } from "@/lib/cache";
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
  const [{ id }, { role }] = await Promise.all([params, session()]);
  const data = await getOrderDossierData(id, role);
  if (!data) notFound();
  const { order: o, screenings, recommendation, docs, events, apps, exp } =
    data;
  return (
    <div className="tp-body">
      <div className="tp-titlerow">
        <div>
          <h1>{displayOrder(o)}</h1>
          <p className="tp-lead">Order dossier</p>
        </div>
        <span className="pill blue">{label(o.status)}</span>
      </div>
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
    </div>
  );
}
