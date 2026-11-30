import { FX_USD_INR } from "./cash-model";
import { label } from "./utils";

export const BANDHAN_PRODUCTS = ["packing_credit_inr", "pcfc"];

const productLabels = new Map([
  ["packing_credit_inr", "INR packing credit"],
  ["pcfc", "PCFC"],
  ["treds", "TReDS"],
  ["ecgc_backed_advance", "ECGC-backed advance"],
]);

export function orderFinancingTerms(
  order: { amount?: number | null; currency?: string | null },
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
  const fxInr =
    typeof option?.fx_inr === "number" && option.fx_inr > 0
      ? option.fx_inr
      : FX_USD_INR;
  const legacyAmount =
    currency === "INR" ? option?.amount_inr : option?.amount_usd;
  const amount =
    typeof option?.amount === "number"
      ? option.amount
      : typeof legacyAmount === "number"
        ? legacyAmount
        : typeof option?.max_amount === "number"
          ? option.max_amount
          : Math.round(
              (Number(order.amount) || 0) *
                0.75 *
                (currency === (order.currency ?? "USD") ? 1 : fxInr),
            );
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
    inrAmount: currency === "INR" ? amount : amount * fxInr,
    rateLabel,
    timingLabel: speed || `funds in ${days} days`,
    canApply: BANDHAN_PRODUCTS.includes(product),
  };
}
