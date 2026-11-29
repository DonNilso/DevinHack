import Link from "next/link";
import { session, checked } from "@/lib/db";
import { displayOrder } from "@/lib/orders";
import { label } from "@/lib/utils";
export default async function Orders() {
  const { role, client, bankId } = await session();
  if (role === "bank") {
    const rows = checked(
      await client
        .from("applications")
        .select("*")
        .eq("bank_id", bankId)
        .order("created_at", { ascending: false }),
    );
    return (
      <>
        <p className="eyebrow">BANK WORKSPACE</p>
        <h1>Applications</h1>
        {rows?.map((a) => (
          <div className="card" key={a.id}>
            <Link href={`/orders/${a.order_id}`}>
              {label(a.product)} · {a.amount} · {a.status}
            </Link>
          </div>
        ))}
        {!rows?.length && <p>No applications received.</p>}
      </>
    );
  }
  const rows = checked(
    await client
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false }),
  );
  return (
    <>
      <p className="eyebrow">APPLICATION REGISTER</p>
      <div className="between">
        <h1>Orders</h1>
        {role === "exporter" && (
          <Link className="button" href="/orders/new">
            New order
          </Link>
        )}
      </div>
      {rows?.map((o) => (
        <Link className="card between" key={o.id} href={`/orders/${o.id}`}>
          <strong className="mono">{displayOrder(o)}</strong>
          <span>{o.buyer_name}</span>
          <span className="pill">{label(o.status)}</span>
        </Link>
      ))}
      {!rows?.length && <p>No orders yet.</p>}
    </>
  );
}
