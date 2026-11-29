import Link from "next/link";
import { session, checked } from "@/lib/db";
import { displayOrder } from "@/lib/orders";
import { label, cash } from "@/lib/utils";
import { Action } from "@/components/action";
import { nextAction } from "@/lib/tracker";
import { quoteDecision, reply } from "./actions";
export default async function Inbox({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const [{ client, role }, { order: selected }] = await Promise.all([
    session(),
    searchParams,
  ]);
  const orders =
      checked(
        await client
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false }),
      ) ?? [],
    o = selected ? orders.find((v) => v.id === selected) : orders[0];
  const [messagesRes, appsRes, recRes] = o
    ? await Promise.all([
        client
          .from("messages")
          .select("*")
          .eq("order_id", o.id)
          .order("created_at"),
        client.from("applications").select("*").eq("order_id", o.id),
        client
          .from("recommendations")
          .select("checklist")
          .eq("order_id", o.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ])
    : [
        { data: [], error: null },
        { data: [], error: null },
        { data: null, error: null },
      ];
  const messages = checked(messagesRes) ?? [],
    apps = checked(appsRes) ?? [],
    rec = checked(recRes);
  const quotes = apps.length
    ? (checked(
        await client
          .from("quotes")
          .select("*")
          .in(
            "application_id",
            apps.map((a) => a.id),
          )
          .order("created_at", { ascending: false }),
      ) ?? [])
    : [];
  const missing: Array<{ document: string }> = Array.isArray(rec?.checklist)
    ? rec.checklist.filter(
        (entry: { present?: boolean; document?: string }) =>
          entry?.present === false && typeof entry.document === "string",
      )
    : [];
  return (
    <>
      <p className="eyebrow">CORRESPONDENCE</p>
      <h1>Application inbox</h1>
      <div className="thread-grid">
        <aside className="card stack">
          <h3>Order threads</h3>
          {orders.map((v) => (
            <Link
              className={`thread ${v.id === o?.id ? "selected" : ""}`}
              href={`/inbox?order=${v.id}`}
              key={v.id}
            >
              <strong>{displayOrder(v)}</strong>
              <small>{label(v.status)}</small>
            </Link>
          ))}
          {!orders.length && <p>No orders yet.</p>}
        </aside>
        {o && (
          <section className="card stack">
            <div className="between">
              <h2>{displayOrder(o)}</h2>
              <Link className="text-link" href={`/orders/${o.id}`}>
                Open dossier
              </Link>
            </div>
            <div className="pin">
              <p className="eyebrow">ACTION ITEMS</p>
              {missing.map((m, i) => (
                <p key={i}>
                  <Link className="text-link" href={`/orders/${o.id}`}>
                    Attach {m.document}
                  </Link>{" "}
                  · missing at assessment
                </p>
              ))}
              {o.extracted_fields?.shipment_date && (
                <p>Latest shipment: {o.extracted_fields.shipment_date}</p>
              )}
              {messages
                .flatMap((m) =>
                  Array.isArray(m.parsed?.action_items)
                    ? m.parsed.action_items
                    : [],
                )
                .map((x, i) => (
                  <p key={i}>{String(x)}</p>
                ))}
              {quotes
                .filter(
                  (q) =>
                    !["accepted", "declined", "expired"].includes(q.status),
                )
                .map((q) => (
                  <p key={q.id}>
                    Answer quote · valid until{" "}
                    {q.valid_until ?? "not specified"}
                  </p>
                ))}
              <p>
                Next:{" "}
                {nextAction[o.status as keyof typeof nextAction] ??
                  "Open dossier"}
              </p>
            </div>
            {quotes.map((q) => {
              const a = apps.find((x) => x.id === q.application_id);
              return (
                <div className="card stack" key={q.id}>
                  <p className="eyebrow">BANK QUOTE · {q.status}</p>
                  <h2 className="mono">
                    {q.rate_pct}% · {cash(q.amount, a?.currency ?? "INR")}
                  </h2>
                  <p>
                    {q.tenor_days} days · Fees {q.fees ?? "not stated"} · Valid
                    until {q.valid_until ?? "not stated"}
                  </p>
                  {role === "exporter" &&
                    a?.status === "quoted" &&
                    !["accepted", "declined", "expired"].includes(q.status) && (
                      <div className="row">
                        {["accepted", "declined"].map((d) => (
                          <Action
                            run={quoteDecision}
                            key={d}
                            title={d === "accepted" ? "Accept" : "Decline"}
                            secondary={d === "declined"}
                          >
                            <input name="order" type="hidden" value={o.id} />
                            <input name="quote" type="hidden" value={q.id} />
                            <input name="decision" type="hidden" value={d} />
                          </Action>
                        ))}
                      </div>
                    )}
                </div>
              );
            })}
            {messages.map((m) => (
              <article className="list-row" key={m.id}>
                <div className="between">
                  <strong>
                    {label(m.sender_type)} · {label(m.channel)}
                  </strong>
                  <small>
                    {new Date(m.created_at).toLocaleString("en-IN")}
                  </small>
                </div>
                <h3>{m.subject}</h3>
                <p style={{ whiteSpace: "pre-wrap" }}>{m.body}</p>
              </article>
            ))}
            {!messages.length && <p>No correspondence yet.</p>}
            <Action run={reply} secondary title="Post workspace note">
              <input name="order" type="hidden" value={o.id} />
              <label>
                In-app message
                <textarea
                  name="body"
                  required
                  placeholder="Add a note to this order…"
                />
              </label>
            </Action>
          </section>
        )}
      </div>
    </>
  );
}
