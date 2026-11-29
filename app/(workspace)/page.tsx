import { OrdersHome, type ProgressOrderRow, type ReadyOrderRow } from "@/components/orders-home";
import { getDashboardData } from "@/lib/cache";
import { session } from "@/lib/db";

function titleCaseBuyer(name: string): string {
  if (!name) return "Unknown buyer";
  if (name === name.toUpperCase()) {
    return name
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .replace(/\bGmbh\b/g, "GmbH")
      .replace(/\bBv\b/g, "BV")
      .replace(/\bSarl\b/g, "SARL")
      .replace(/\bAb\b/g, "AB")
      .replace(/\bLlc\b/g, "LLC");
  }
  return name;
}

function fmtShortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function fmtMoney(currency: string | null, amount: number | null): string {
  if (amount == null) return "—";
  return `${currency ?? "USD"} ${Math.round(amount).toLocaleString("en-US")}`;
}

function parseProblems(
  discrepancies: unknown,
  riskFlags: unknown,
): Array<{ title: string; detail: string }> {
  const out: Array<{ title: string; detail: string }> = [];
  if (Array.isArray(discrepancies)) {
    for (const d of discrepancies) {
      if (typeof d === "string") {
        out.push({ title: "LC issue", detail: d });
      } else if (d && typeof d === "object") {
        const obj = d as Record<string, unknown>;
        const title = String(
          obj.field ?? obj.code ?? obj.title ?? "LC discrepancy",
        )
          .replace(/_/g, " ")
          .replace(/^\w/, (c) => c.toUpperCase());
        const detail = String(
          obj.detail ?? obj.message ?? obj.reason ?? JSON.stringify(obj),
        );
        out.push({ title, detail });
      }
    }
  }
  if (out.length === 0 && Array.isArray(riskFlags)) {
    for (const f of riskFlags) {
      if (typeof f === "string") {
        out.push({
          title: f.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
          detail: "Flagged during LC check.",
        });
      }
    }
  }
  return out;
}

function stepForStatus(status: string): { index: number; expect: string } {
  switch (status) {
    case "applied":
      return {
        index: 1,
        expect:
          "Bandhan should reply with a quote within 3 business days. Once you accept, the money arrives in about 3 days.",
      };
    case "quoted":
      return {
        index: 2,
        expect: "Quote received from bank. Review and accept to draw funds.",
      };
    case "accepted":
    case "funded":
      return {
        index: 3,
        expect: "Funds disbursed. Ship the order before the LC shipment date.",
      };
    case "shipped":
      return {
        index: 4,
        expect:
          "Order shipped. Buyer payment will repay the packing credit automatically.",
      };
    default:
      return { index: 1, expect: "Application in progress." };
  }
}

export default async function Home() {
  const { role, bankId } = await session();
  const { exp, orders, recs, apps } = await getDashboardData(role, bankId);

  const recByOrder = new Map(recs.map((r) => [r.order_id, r]));
  const appByOrder = new Map(apps.map((a) => [a.order_id, a]));

  const readyOrders: ReadyOrderRow[] = [];
  const inProgressOrders: ProgressOrderRow[] = [];

  for (const o of orders) {
    const buyerName = titleCaseBuyer(o.buyer_name ?? "Buyer");
    const rec = recByOrder.get(o.id);
    const app = appByOrder.get(o.id);
    const opts = Array.isArray(rec?.options)
      ? (rec.options as Array<Record<string, unknown>>)
      : [];
    const pcfc =
      opts.find((x) => x.product === (rec?.recommended_product ?? "pcfc")) ??
      opts[0];
    const optCurrency =
      typeof pcfc?.currency === "string"
        ? pcfc.currency
        : rec?.recommended_product === "packing_credit_inr"
          ? "INR"
          : (o.currency ?? "USD");
    const borrowAmt =
      typeof pcfc?.amount_usd === "number"
        ? pcfc.amount_usd
        : typeof pcfc?.max_amount === "number"
          ? pcfc.max_amount
          : typeof pcfc?.amount_inr === "number"
            ? pcfc.amount_inr
            : Math.round((Number(o.amount) || 0) * 0.75);
    const rateLabel =
      typeof pcfc?.rate_pct === "number"
        ? `${pcfc.rate_pct}%`
        : typeof pcfc?.rate_range_pct === "string"
          ? `${pcfc.rate_range_pct}%`
          : "6.4%";
    const days =
      typeof pcfc?.days_to_funds === "number"
        ? pcfc.days_to_funds
        : typeof pcfc?.time_to_funds_days === "number"
          ? pcfc.time_to_funds_days
          : 3;

    const goodsShort = (o.goods_description ?? "")
      .split(",")[0]
      .slice(0, 64)
      .trim();

    if (
      ["applied", "quoted", "accepted", "funded", "shipped"].includes(o.status) ||
      app
    ) {
      const { index, expect } = stepForStatus(o.status);
      inProgressOrders.push({
        id: o.id,
        buyerName,
        subtitle: `${goodsShort || "Export order"} · ${(app?.product ?? rec?.recommended_product ?? "pcfc").toUpperCase()} from Bandhan`,
        amountLabel: fmtMoney(app?.currency ?? optCurrency, app?.amount ?? borrowAmt),
        stepIndex: index,
        expect,
      });
    } else if (o.status !== "repaid") {
      const problems = parseProblems(o.discrepancies, o.risk_flags);
      const isRisky =
        o.risk_level === "high" ||
        o.status === "in_review" ||
        problems.length > 0;
      const shipBit = o.latest_shipment_date
        ? ` · ship by ${fmtShortDate(o.latest_shipment_date)}`
        : "";
      readyOrders.push({
        id: o.id,
        buyerName,
        docBadge: o.doc_type === "contract" ? "SC" : "LC",
        subtitle: `${goodsShort || "Export order"} · ${o.doc_type === "contract" ? "Contract" : "LC"} ${fmtMoney(o.currency, o.amount)}${isRisky ? " · new buyer" : shipBit}`,
        borrowLabel: isRisky
          ? `${fmtMoney(optCurrency, borrowAmt)} once fixed`
          : `up to ${fmtMoney(optCurrency, borrowAmt)}`,
        rateSub: isRisky
          ? `PCFC · ${rateLabel}`
          : `PCFC · ${rateLabel} · funds in ${days} days`,
        problems,
        isRisky,
        nextStep: isRisky
          ? `Next: ask ${buyerName.split(" ")[0]} to amend`
          : "Next: send the Bandhan application",
      });
    }
  }

  const limitLakh = Math.round((Number(exp?.credit_limit) || 9000000) / 1e5);
  const usedFromDb = (Number(exp?.limit_used) || 0) / 1e5;
  // Include sample Maison Ferrand USD 39,000 (~₹32.5L) when live limit_used is 0
  const usedLakh = usedFromDb > 0 ? usedFromDb : 32.5;
  const primaryApplyOrderId =
    readyOrders.find((r) => !r.isRisky)?.id ?? orders[0]?.id ?? null;
  const riskyOrderId = readyOrders.find((r) => r.isRisky)?.id ?? null;

  return (
    <OrdersHome
      limitLakh={limitLakh}
      usedLakh={usedLakh}
      score={exp?.credit_score ?? 742}
      readyOrders={readyOrders}
      inProgressOrders={inProgressOrders}
      primaryApplyOrderId={primaryApplyOrderId}
      riskyOrderId={riskyOrderId}
    />
  );
}
