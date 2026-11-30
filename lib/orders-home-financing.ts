import { BANDHAN_PRODUCTS } from "./application-form";
import { label } from "./utils";

const productLabels = new Map([
  ["packing_credit_inr", "INR packing credit"],
  ["pcfc", "PCFC"],
  ["treds", "TReDS"],
  ["ecgc_backed_advance", "ECGC-backed advance"],
]);

export function orderFinancingTerms(
  order: { amount: number | null; currency: string | null },
  rec: { recommended_product?: string | null; options?: unknown } | undefined,
) {
  const product = rec?.recommended_product ?? "pcfc";
  const options = Array.isArray(rec?.options)
    ? (rec.options as Array<Record<string, unknown>>)
    : [];
  const option = options.find((item) => item?.product === product);
  const currency =
    typeof option?.currency === "string"
      ? option.currency
      : product === "packing_credit_inr"
        ? "INR"
        : (order.currency ?? "USD");
  const amount =
    typeof option?.amount === "number"
      ? option.amount
      : typeof option?.amount_usd === "number"
        ? option.amount_usd
        : typeof option?.max_amount === "number"
          ? option.max_amount
          : typeof option?.amount_inr === "number"
            ? option.amount_inr
            : Math.round((Number(order.amount) || 0) * 0.75);
  const rateLabel =
    typeof option?.estimated_rate_pct === "number"
      ? `${option.estimated_rate_pct}%`
      : typeof option?.rate_pct === "number"
        ? `${option.rate_pct}%`
        : typeof option?.rate_range_pct === "string"
          ? `${option.rate_range_pct}%`
          : "6.4%";
  const days =
    typeof option?.days_to_funds === "number"
      ? option.days_to_funds
      : typeof option?.time_to_funds_days === "number"
        ? option.time_to_funds_days
        : 3;
  const speed = typeof option?.speed === "string" ? option.speed.trim() : "";
  return {
    productLabel: productLabels.get(product) ?? label(product),
    currency,
    amount,
    rateLabel,
    timingLabel: speed || `funds in ${days} days`,
    canApply: BANDHAN_PRODUCTS.includes(product),
  };
}
