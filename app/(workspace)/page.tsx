import Link from "next/link";
import {
  ArrowUpRight,
  Columns3,
  CalendarRange,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { checked, myExporter, session } from "@/lib/db";
import { displayOrder } from "@/lib/orders";
import { cash, label } from "@/lib/utils";
import { cashWindow, daysInStatus, nextAction } from "@/lib/tracker";
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const { role, client, bankId } = await session(),
    { view, q } = await searchParams;
  let appQuery = client.from("applications").select("*");
  if (role === "bank") appQuery = appQuery.eq("bank_id", bankId);
  const [appResult, exp] = await Promise.all([
    appQuery,
    role === "exporter" ? myExporter() : null,
  ]);
  const apps = checked(appResult) ?? [];
  let orderQuery = client
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
  if (role === "bank")
    orderQuery = orderQuery.in(
      "id",
      apps.map((a) => a.order_id),
    );
  const orders =
      role === "bank" && !apps.length ? [] : (checked(await orderQuery) ?? []),
    ids = orders.map((o) => o.id);
  const [events, banks, recs, quotes] = await Promise.all([
    ids.length
      ? client.from("order_events").select("*").in("order_id", ids)
      : Promise.resolve({ data: [], error: null }),
    client.from("banks").select("id,name"),
    ids.length
      ? client
          .from("recommendations")
          .select("order_id,recommended_product")
          .in("order_id", ids)
      : Promise.resolve({ data: [], error: null }),
    apps.length
      ? client
          .from("quotes")
          .select("*")
          .in(
            "application_id",
            apps.map((a) => a.id),
          )
      : Promise.resolve({ data: [], error: null }),
  ]).then((r) => r.map((v) => checked(v) ?? []));
  const cashItems = cashWindow(orders, apps, quotes, events),
    filtered = orders.filter((o) =>
      `${displayOrder(o)} ${o.buyer_name ?? ""} ${o.lc_number ?? ""}`
        .toLowerCase()
        .includes((q ?? "").toLowerCase()),
    );
  const open = orders.filter(
    (o) => !["repaid", "cancelled"].includes(o.status),
  );
  return (
    <>
      <p className="eyebrow">TRADE OPERATIONS &nbsp; / &nbsp; OVERVIEW</p>
      <div className="between">
        <div>
          <h1>Application tracker</h1>
          <p>
            {exp?.legal_name ??
              `${role[0].toUpperCase() + role.slice(1)} workspace`}{" "}
            · From export order to repayment
          </p>
        </div>
        {role === "exporter" ? (
          <Link className="button" href={exp ? "/orders/new" : "/onboard"}>
            <Plus size={16} />
            {exp ? "New order" : "Set up profile"}
          </Link>
        ) : role === "analyst" ? (
          <Link className="button" href="/review">
            Open review queue
          </Link>
        ) : null}
      </div>
      <div className="stats space">
        {[
          ["Active orders", String(open.length)],
          ...(role === "exporter"
            ? [
                ["Cash-flow score", exp?.credit_score ?? "—"],
                ["Credit limit", cash(exp?.credit_limit)],
                ["Limit used", cash(exp?.limit_used)],
              ]
            : [
                [
                  "Flagged packs",
                  orders.filter((o) => o.status === "in_review").length,
                ],
                ["Applications", apps.length],
                ["Quotes", quotes.length],
              ]),
        ].map(([k, v]) => (
          <section key={k}>
            <p className="eyebrow">{k}</p>
            <div className="metric">{v}</div>
          </section>
        ))}
      </div>
      <nav className="tabs">
        <Link className={view !== "cash" ? "current" : ""} href="/">
          <Columns3 size={17} /> Applications board
        </Link>
        <Link className={view === "cash" ? "current" : ""} href="/?view=cash">
          <CalendarRange size={17} /> 90-day cash view
        </Link>
      </nav>
      {view === "cash" ? (
        <section className="card stack">
          <p className="eyebrow">TREASURY OUTLOOK</p>
          <h2>Cash calendar</h2>
          <p>
            Draws are recorded events. Principal due dates use accepted quote
            tenor. Expected buyer payments require a payment date; LC expiry is
            not a payment promise.
          </p>
          {cashItems.length ? (
            <>
              <div className="cash-strip">
                {Array.from({ length: 13 }, (_, i) => {
                  const start = Date.parse(
                      new Date().toISOString().slice(0, 10),
                    ),
                    week = cashItems.filter(
                      (v) =>
                        Math.floor(
                          (Date.parse(v.date) - start) / (7 * 86400000),
                        ) === i,
                    );
                  return (
                    <div key={i}>
                      <div
                        style={{ height: Math.min(64, week.length * 10) + 2 }}
                      />
                      <small>W{i + 1}</small>
                    </div>
                  );
                })}
              </div>
              {cashItems.map((c, i) => (
                <Link
                  key={i}
                  className="list-row between"
                  href={`/orders/${c.id}`}
                >
                  <span>
                    {c.date} · {c.kind}
                    {c.estimated ? " (est.)" : ""}
                  </span>
                  <strong className="mono">{cash(c.amount, c.currency)}</strong>
                </Link>
              ))}
            </>
          ) : (
            <p className="pin">No dated cash movements in the next 90 days.</p>
          )}
        </section>
      ) : (
        <>
          <form className="filter-bar">
            <SlidersHorizontal size={16} />
            <input
              aria-label="Filter orders"
              name="q"
              defaultValue={q}
              placeholder="Filter by buyer, order or LC…"
            />
            <button className="button secondary">Filter</button>
          </form>
          <div className="board">
            {Object.entries(nextAction).map(([status, next]) => {
              const group = filtered.filter((o) => o.status === status);
              return (
                <section className="lane" key={status}>
                  <div className="between">
                    <h3>
                      <i className={`status-dot ${status}`} />
                      {label(status)}
                    </h3>
                    <small>{group.length}</small>
                  </div>
                  {group.map((o) => {
                    const a = apps.find((a) => a.order_id === o.id),
                      bank = banks.find((b) => b.id === a?.bank_id),
                      p =
                        a?.product ??
                        recs.find((r) => r.order_id === o.id)
                          ?.recommended_product;
                    return (
                      <Link
                        key={o.id}
                        href={`/orders/${o.id}`}
                        className="order-card"
                      >
                        <p className="eyebrow">
                          {bank?.name ?? "NO BANK ASSIGNED"}
                        </p>
                        <h3 className="mono">{displayOrder(o)}</h3>
                        <p>{o.buyer_name ?? "Buyer not extracted"}</p>
                        <strong className="mono">
                          {cash(
                            a?.amount ?? o.amount,
                            a?.currency ?? o.currency ?? "INR",
                          )}
                        </strong>
                        <small>
                          {p ? label(p) : "Product pending"} ·{" "}
                          {daysInStatus(o, events)}d in status
                        </small>
                        <span>
                          {next}
                          <ArrowUpRight size={13} />
                        </span>
                      </Link>
                    );
                  })}
                  {!group.length && <p className="empty-lane">No orders</p>}
                </section>
              );
            })}
          </div>
        </>
      )}
      <p className="footnote">
        Tradepassport tracks applications. Partner banks provide financing.
      </p>
    </>
  );
}
