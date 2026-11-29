type Row = Record<string, any>;

export const BANDHAN_PRODUCTS = ["packing_credit_inr", "pcfc"];

/** Values for the Bandhan packing-credit form, or null when the product is not eligible. */
export function bandhanDraft(o: Row, exp: Row, rec: Row | null | undefined) {
  const product = rec?.recommended_product;
  if (!rec || !BANDHAN_PRODUCTS.includes(product)) return null;

  const opts = Array.isArray(rec.options)
    ? (rec.options as Array<Record<string, unknown>>)
    : [];
  const opt = opts.find((x) => x.product === product) ?? opts[0];
  const ccy: string =
    product === "packing_credit_inr" ? "INR" : (o.currency ?? "USD");
  const fx =
    ccy === (o.currency ?? "USD")
      ? 1
      : typeof opt?.fx_inr === "number" && opt.fx_inr > 0
        ? opt.fx_inr
        : 83.4;
  const specific = ccy === "INR" ? opt?.amount_inr : opt?.amount_usd;
  const chosen =
    typeof opt?.amount !== "number"
      ? undefined
      : opt.currency === ccy
        ? opt.amount
        : ccy === "INR" && opt.currency === (o.currency ?? "USD")
          ? opt.amount * fx
          : undefined;
  const amount = Math.round(
    typeof specific === "number"
      ? specific
      : typeof chosen === "number"
        ? chosen
        : typeof opt?.max_amount === "number" &&
            (ccy !== "INR" || opt.currency === "INR")
          ? opt.max_amount
          : (Number(o.amount) || 0) * 0.75 * fx,
  );

  const lc = (o.extracted_fields ?? {}) as Record<string, unknown>;
  const pick = (...candidates: unknown[]) =>
    String(
      candidates.find((v) => typeof v === "string" && v.trim()) ?? "",
    ).trim();
  const country = pick(o.buyer_country, lc.buyer_address);
  const values: Record<string, string> = {
    branch: "Bandhan Bank, Tiruppur",
    account_no: "101800042731",
    iec_no: exp.iec_code ?? "",
    lei_no: exp.lei ?? "9845001SKE26TIRP0042",
    dgft_uin: exp.dgft_uin ?? "N/A",
    exporter_name: exp.legal_name,
    exporter_address: exp.address ?? "Tiruppur, Tamil Nadu",
    currency_and_amount: `${ccy} ${amount}`,
    importer_name_address: `${pick(o.buyer_name, lc.buyer_name, "Buyer")}${country ? `, ${country}` : ""}`,
    importer_lei: "Not available",
    invoice_no_date: pick(
      o.reference,
      [lc.invoice_number, lc.invoice_date].filter(Boolean).join(" "),
      o.lc_number,
    ),
    invoice_value_incoterms: `${o.currency ?? "USD"} ${o.amount ?? 0} / ${pick(o.incoterms, lc.incoterms, "CIF")}`,
    goods_description: pick(o.goods_description, lc.goods, "Export goods"),
    hs_code: String(lc.hs_code ?? "6109.10.00").trim(),
    port_of_loading: pick(
      o.port_of_loading,
      lc.port_loading,
      "Chennai Seaport, India",
    ),
    port_of_discharge_country: pick(
      o.port_of_discharge,
      lc.port_discharge,
      "Hamburg, Germany",
    ),
    country_of_origin: pick(lc.origin, "India"),
    mode_of_shipment: "Sea",
    expected_shipment_date: pick(o.latest_shipment_date, lc.shipment_date),
    licence_details: "N/A",
    advance_payment: `${o.currency ?? "USD"} 0`,
    credit_account_no: "101800042731",
    charges_debit_account: "101800042731",
    company_name_stamp: exp.legal_name,
    end_use: `Raw materials, manufacturing and packing for export under ${o.lc_number ?? o.reference ?? "export order"}`,
  };
  return { product: product as string, ccy, amount, values };
}

export function bandhanFilename(o: Row) {
  return `bandhan-packing-credit-${o.reference ?? String(o.id).slice(0, 8)}.pdf`;
}
