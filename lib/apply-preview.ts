import { orderFinancingTerms } from "./orders-home-financing";

type Row = Record<string, any>;

/** Financing terms shown on the Apply page: the sent application's amount, else the saved recommendation like Orders home. */
export function applyPreviewTerms(
  o: Row,
  exp: Row | null | undefined,
  rec: Row | null | undefined,
  sentApp?: Row | null,
) {
  const terms = orderFinancingTerms(o, rec ?? undefined);
  const currency: string = sentApp?.currency ?? terms.currency;
  const amount = Number(sentApp?.amount ?? terms.amount);
  const inrAmount = currency === "INR" ? amount : amount * terms.fxInr;
  const borrowLabel = `${currency} ${Math.round(amount).toLocaleString("en-US")}`;
  const limitLakh = Math.round((Number(exp?.credit_limit) || 9000000) / 1e5);
  const lcAmountLabel = `${o.currency ?? "USD"} ${(Number(o.amount) || 0).toLocaleString("en-US")}`;
  return {
    borrowLabel,
    rateLine: `${terms.productLabel} at ${terms.rateLabel} from Bandhan · ${terms.timingLabel}`,
    limitDetail: `${borrowLabel} ≈ ₹${(inrAmount / 1e5).toFixed(1)}L of your ₹${limitLakh}L`,
    optionDetail: `${terms.productLabel} at ${terms.rateLabel}`,
    amountField: `${borrowLabel} (${terms.productLabel} against ${lcAmountLabel})`,
  };
}
