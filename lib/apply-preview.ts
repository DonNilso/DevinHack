import { orderFinancingTerms } from "./orders-home-financing";

type Row = Record<string, any>;

/** Financing terms shown on the Apply page, taken from the saved recommendation like Orders home. */
export function applyPreviewTerms(
  o: Row,
  exp: Row | null | undefined,
  rec: Row | null | undefined,
) {
  const terms = orderFinancingTerms(o, rec ?? undefined);
  const borrowLabel = `${terms.currency} ${Math.round(terms.amount).toLocaleString("en-US")}`;
  const limitLakh = Math.round((Number(exp?.credit_limit) || 9000000) / 1e5);
  const lcAmountLabel = `${o.currency ?? "USD"} ${(Number(o.amount) || 0).toLocaleString("en-US")}`;
  return {
    borrowLabel,
    rateLine: `${terms.productLabel} at ${terms.rateLabel} from Bandhan · ${terms.timingLabel}`,
    limitDetail: `${borrowLabel} ≈ ₹${(terms.inrAmount / 1e5).toFixed(1)}L of your ₹${limitLakh}L`,
    optionDetail: `${terms.productLabel} at ${terms.rateLabel}`,
    amountField: `${borrowLabel} (${terms.productLabel} against ${lcAmountLabel})`,
  };
}
