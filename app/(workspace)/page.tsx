import Link from "next/link";
import { Plus } from "lucide-react";
import { checked, myExporter, session } from "@/lib/db";
import { displayOrder } from "@/lib/orders";
import { cash } from "@/lib/utils";
import { cashWindow, daysInStatus } from "@/lib/tracker";
import { DashboardBoard, type BoardCard } from "@/components/dashboard-board";
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const [{ role, client, bankId }, { view, q }] = await Promise.all([
    session(),
    searchParams,
  ]);
  let appQuery = client.from("applications").select("*");
  if (role === "bank") appQuery = appQuery.eq("bank_id", bankId);
  const [appResult, exp, banksResult, initialOrdersResult] = await Promise.all([
    appQuery,
    role === "exporter" ? myExporter() : null,
    client.from("banks").select("id,name"),
    role !== "bank"
      ? client
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false })
      : null,
  ]);
  const apps = checked(appResult) ?? [],
    banks = checked(banksResult) ?? [];
  const orders =
    role === "bank"
      ? apps.length
        ? (checked(
            await client
              .from("orders")
              .select("*")
              .in(
                "id",
                apps.map((a) => a.order_id),
              )
              .order("created_at", { ascending: false }),
          ) ?? [])
        : []
      : (checked(initialOrdersResult!) ?? []);
  const ids = orders.map((o) => o.id);
  const [events, recs, quotes] = await Promise.all([
    ids.length
      ? client.from("order_events").select("*").in("order_id", ids)
      : Promise.resolve({ data: [], error: null }),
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
  const now = new Date(),
    todayStart = Date.parse(now.toISOString().slice(0, 10)),
    cashItems = cashWindow(orders, apps, quotes, events, now);
  const appByOrder = new Map(apps.map((a) => [a.order_id, a])),
    bankById = new Map(banks.map((b) => [b.id, b.name])),
    recByOrder = new Map(recs.map((r) => [r.order_id, r.recommended_product]));
  const cards: BoardCard[] = orders.map((o) => {
    const a = appByOrder.get(o.id);
    return {
      id: o.id,
      status: o.status,
      display: displayOrder(o),
      buyerName: o.buyer_name ?? null,
      lcNumber: o.lc_number ?? null,
      bankName: a?.bank_id ? (bankById.get(a.bank_id) ?? null) : null,
      product: a?.product ?? recByOrder.get(o.id) ?? null,
      amount: a?.amount ?? o.amount ?? null,
      currency: a?.currency ?? o.currency ?? "INR",
      days: daysInStatus(o, events, now.getTime()),
    };
  });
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
      <DashboardBoard
        cards={cards}
        cashItems={cashItems}
        initialView={view === "cash" ? "cash" : "board"}
        initialQuery={q ?? ""}
        todayStart={todayStart}
      />
      <p className="footnote">
        Tradepassport tracks applications. Partner banks provide financing.
      </p>
    </>
  );
}
