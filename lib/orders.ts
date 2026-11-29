import "server-only";
import { z } from "zod";
import { db, checked, myExporter } from "./db";
import { invalidateWorkspaceCache } from "./cache";
export async function ownedOrder(id: unknown) {
  const exp = await myExporter();
  if (!exp) throw new Error("Complete onboarding first.");
  const client = await db(),
    order = checked(
      await client
        .from("orders")
        .select("*")
        .eq("id", z.uuid().parse(id))
        .eq("exporter_id", exp.id)
        .single(),
    );
  if (!order) throw new Error("Order not found.");
  return { exp, order, client };
}
export function displayOrder(order: Record<string, any>) {
  return (
    order.extracted_fields?.invoice_number ||
    order.order_ref ||
    order.reference ||
    order.lc_number ||
    String(order.id).slice(0, 8)
  );
}
export async function event(
  client: Awaited<ReturnType<typeof db>>,
  id: string,
  from: string | null,
  to: string,
  payload: Record<string, unknown>,
) {
  checked(
    await client.from("order_events").insert({
      order_id: id,
      event_type: String(payload.action ?? "status_change"),
      from_status: from,
      to_status: to,
      payload,
    }),
  );
  invalidateWorkspaceCache();
}
