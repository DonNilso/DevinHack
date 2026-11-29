import Link from "next/link";
import { session } from "@/lib/db";
import { getOrdersListData } from "@/lib/cache";
import { displayOrder } from "@/lib/orders";
import { label } from "@/lib/utils";
export default async function Orders() {
  const { role, bankId } = await session();
  const rows = await getOrdersListData(role, bankId);
  if (role === "bank") {
    return (
      <div className="tp-body">
        <div className="tp-titlerow">
          <h1>Applications</h1>
        </div>
        {rows.map((a) => (
          <div className="card" key={a.id}>
            <Link href={`/orders/${a.order_id}`}>
              {label(a.product)} · {a.amount} · {a.status}
            </Link>
          </div>
        ))}
        {!rows.length && <p>No applications received.</p>}
      </div>
    );
  }
  return (
    <div className="tp-body">
      <div className="tp-titlerow">
        <h1>Orders</h1>
        {role === "exporter" && (
          <Link className="button" href="/orders/new">
            New order
          </Link>
        )}
      </div>
      {rows.map((o) => (
        <Link className="card between" key={o.id} href={`/orders/${o.id}`}>
          <strong className="mono">{displayOrder(o)}</strong>
          <span>{o.buyer_name}</span>
          <span className="pill">{label(o.status)}</span>
        </Link>
      ))}
      {!rows.length && <p>No orders yet.</p>}
    </div>
  );
}
