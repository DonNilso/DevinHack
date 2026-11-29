export const nextAction = {
  uploaded: "Screen and compare options",
  recommended: "Confirm pack and prepare form",
  in_review: "Await analyst decision",
  returned: "Read analyst feedback",
  applied: "Await bank reply",
  quoted: "Review quote and decide",
  disbursed: "Track shipment",
  shipped: "Track discounting",
  discounted: "Track repayment",
  repaid: "Pack complete",
  cancelled: "No further action",
};
export const advanceTo: Record<string, string> = {
  quoted: "disbursed",
  disbursed: "shipped",
  shipped: "discounted",
  discounted: "repaid",
};
type Row = Record<string, any>;
export function daysInStatus(o: Row, events: Row[], now = Date.now()) {
  const latest = events
    .filter(
      (e) =>
        e.order_id === o.id &&
        e.to_status === o.status &&
        e.from_status !== e.to_status,
    )
    .map((e) => String(e.created_at))
    .sort()
    .at(-1);
  return Math.max(
    0,
    Math.floor((now - Date.parse(latest ?? o.created_at)) / 86400000),
  );
}
export type CashItem = {
  id: string;
  date: string;
  kind: "Draw" | "Repayment due" | "Buyer payment";
  amount: number;
  currency: string;
  estimated: boolean;
};
export function cashWindow(
  orders: Row[],
  apps: Row[],
  quotes: Row[],
  events: Row[],
  now = new Date(),
) {
  const start = Date.parse(now.toISOString().slice(0, 10)),
    end = start + 90 * 86400000,
    items: CashItem[] = [];
  const add = (v: CashItem) => {
    const t = Date.parse(v.date);
    if (t >= start && t < end && Number.isFinite(v.amount) && v.currency)
      items.push(v);
  };
  for (const a of apps) {
    const o = orders.find((o) => o.id === a.order_id);
    if (!o || ["cancelled", "repaid"].includes(o.status)) continue;
    const q = quotes.find(
        (q) => q.application_id === a.id && q.status === "accepted",
      ),
      draw = events.find(
        (e) =>
          e.order_id === o.id &&
          e.to_status === "disbursed" &&
          e.from_status !== "disbursed",
      );
    if (draw) {
      const d = Date.parse(draw.created_at);
      add({
        id: o.id,
        date: draw.created_at.slice(0, 10),
        kind: "Draw",
        amount: Number(q?.amount ?? a.amount),
        currency: a.currency,
        estimated: false,
      });
      if (q?.tenor_days && Number.isFinite(d))
        add({
          id: o.id,
          date: new Date(d + q.tenor_days * 86400000)
            .toISOString()
            .slice(0, 10),
          kind: "Repayment due",
          amount: Number(q.amount),
          currency: a.currency,
          estimated: true,
        });
    }
  }
  for (const o of orders) {
    const lc = o.extracted_fields,
      expected = o.expected_payment_date ?? lc?.expected_payment_date;
    if (!["cancelled", "repaid"].includes(o.status) && expected)
      add({
        id: o.id,
        date: expected,
        kind: "Buyer payment",
        amount: Number(lc?.amount ?? o.amount),
        currency: lc?.currency ?? o.currency,
        estimated: true,
      });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date));
}
