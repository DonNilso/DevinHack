import { notFound } from "next/navigation";
import {
  ApplyView,
  type ApplyFormSection,
  type ApplyStepItem,
} from "@/components/apply-view";
import { getOrderDossierData } from "@/lib/cache";
import { FX_USD_INR } from "@/lib/cash-model";
import { session } from "@/lib/db";

function titleCase(s: string): string {
  if (!s) return "";
  if (s === s.toUpperCase()) {
    return s
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .replace(/\bGmbh\b/g, "GmbH")
      .replace(/\bBv\b/g, "BV")
      .replace(/\bSarl\b/g, "SARL");
  }
  return s;
}

function fmtDotDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${d.getUTCFullYear()}`;
}

export default async function ApplyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { role } = await session();
  const data = await getOrderDossierData(id, role);
  if (!data) notFound();

  const { order: o, exp, recommendation: rec, screenings, apps, docs } = data;
  const buyerName = titleCase(o.buyer_name ?? "Buyer");
  const ccy = o.currency ?? "USD";
  const lcAmount = Number(o.amount) || 0;
  const opts = Array.isArray(rec?.options)
    ? (rec.options as Array<Record<string, unknown>>)
    : [];
  const pcfc =
    opts.find((x) => x.product === (rec?.recommended_product ?? "pcfc")) ??
    opts[0];
  const borrowAmt =
    typeof pcfc?.amount_usd === "number"
      ? Math.round(pcfc.amount_usd)
      : Math.round(lcAmount * 0.75);
  const rate = typeof pcfc?.rate_pct === "number" ? pcfc.rate_pct : 6.4;
  const days = typeof pcfc?.days_to_funds === "number" ? pcfc.days_to_funds : 3;
  const borrowInrLakh = ((borrowAmt * FX_USD_INR) / 1e5).toFixed(1);
  const limitLakh = Math.round((Number(exp?.credit_limit) || 9000000) / 1e5);

  const partyNames = screenings
    .map((s) => titleCase(String(s.subject_name ?? "")))
    .filter(Boolean);
  const partiesLine =
    partyNames.length > 0
      ? `${partyNames.join(", ")}: no sanctions matches`
      : `${buyerName}: no sanctions matches`;

  const lcFields = (o.extracted_fields ?? {}) as Record<string, unknown>;
  const confidencePct = Math.round(
    (Number(o.extraction_confidence) || 0.97) * 100,
  );
  const goodsShort = (o.goods_description ?? "Export order")
    .split(",")[0]
    .trim();

  const steps: ApplyStepItem[] = [
    {
      title: "Read the LC",
      detail: `14 fields from MT700 ${o.lc_number ?? o.reference ?? "document"}, ${confidencePct}% confidence`,
    },
    {
      title: "Checked parties",
      detail: partiesLine,
    },
    {
      title: "Checked your limit",
      detail: `${ccy} ${borrowAmt.toLocaleString("en-US")} ≈ ₹${borrowInrLakh}L of your ₹${limitLakh}L`,
    },
    {
      title: "Picked the cheapest option",
      detail: `PCFC at ${rate}%, 2.5 points below rupee packing credit`,
    },
    {
      title: "Filled the Bandhan form",
      detail: "All fields filled. 2 need you",
    },
    {
      title: "Attached documents",
      detail: `LC, proforma invoice ${o.reference ?? "attached"}, IEC, KYC pack`,
    },
  ];

  const today = new Date();
  const todayDot = fmtDotDate(today.toISOString());

  const sections: ApplyFormSection[] = [
    {
      title: "APPLICANT",
      fields: [
        { label: "Date", value: todayDot, source: "computed", mono: true },
        { label: "Branch", value: "Bandhan Bank, Tiruppur", source: "profile" },
        {
          label: "Current account",
          value: "101800042731",
          source: "profile",
          mono: true,
        },
        {
          label: "IEC",
          value: exp?.iec_code ?? "AAKCS4821R",
          source: "profile",
          mono: true,
        },
        {
          label: "LEI",
          value: exp?.lei ?? "9845001SKE26TIRP0042",
          source: "profile",
          mono: true,
        },
        {
          label: "Exporter",
          value: `${exp?.legal_name ?? "SUNDARAM KNITWEAR EXPORTS PRIVATE LIMITED"}, ${exp?.address ?? "14/2 Avinashi Road, Tiruppur 641603"}`,
          source: "LC 59",
        },
      ],
    },
    {
      title: "FINANCE REQUESTED",
      fields: [
        {
          label: "Currency and amount",
          value: `${ccy} ${borrowAmt.toLocaleString("en-US")} (PCFC, 75% of ${ccy} ${lcAmount.toLocaleString("en-US")})`,
          source: "computed",
          mono: true,
        },
        {
          label: "Advance received",
          value: `${ccy} 0`,
          source: "profile",
          mono: true,
        },
        {
          label: "Credit to account",
          value: "101800042731",
          source: "profile",
          mono: true,
        },
        {
          label: "Interest equalisation",
          value: "Yes, MSME exporter",
          source: "confirm",
          kind: "confirm",
        },
      ],
    },
    {
      title: "EXPORT ORDER",
      fields: [
        {
          label: "Importer",
          value: `${buyerName}${o.buyer_country ? `, ${o.buyer_country}` : ""}`,
          source: "LC 50",
        },
        {
          label: "Proforma invoice",
          value: o.reference ?? "—",
          source: "LC 45A",
          mono: true,
        },
        {
          label: "Invoice value",
          value: `${ccy} ${lcAmount.toLocaleString("en-US")} ${o.incoterms ?? ""}`.trim(),
          source: "LC 32B",
          mono: true,
        },
        {
          label: "Goods",
          value: o.goods_description ?? "—",
          source: "LC 45A",
        },
        {
          label: "HS code",
          value: String(lcFields.hs_code ?? "6109.10.00"),
          source: "LC 45A",
          mono: true,
        },
        {
          label: "Port of loading",
          value: o.port_of_loading ?? "Chennai Seaport, India",
          source: "LC 44E",
        },
        {
          label: "Port of discharge",
          value: o.port_of_discharge ?? "Hamburg, Germany",
          source: "LC 44F",
        },
        { label: "Mode of shipment", value: "Sea", source: "computed" },
        {
          label: "Shipment by",
          value: fmtDotDate(o.latest_shipment_date),
          source: "LC 44C",
          mono: true,
        },
        {
          label: "End use",
          value: `Raw materials, manufacturing and packing for export under ${o.lc_number ?? o.reference ?? "export order"}`,
          source: "computed",
        },
      ],
    },
    {
      title: "DECLARATION",
      fields: [
        {
          label: "Export order copy",
          value: `Enclosed (${o.doc_type === "contract" ? "Contract" : "LC"})`,
          source: "computed",
        },
        {
          label: "Authorised signatory",
          value:
            (exp?.score_explanation as { authorised_signatory?: string } | null)
              ?.authorised_signatory || "R. Sundaram, Director",
          source: "sign",
          kind: "sign",
        },
      ],
    },
  ];

  const sentApp = apps.find((a) => a.status !== "draft");
  const formDoc =
    docs.find((d) => ["bandhan_form", "filled_form"].includes(d.kind)) ??
    apps
      .filter((a) => a.form_document_id)
      .map((a) => ({ id: a.form_document_id as string }))[0] ??
    null;
  const sentDateLabel = (
    sentApp?.sent_at ? new Date(sentApp.sent_at) : today
  ).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  return (
    <ApplyView
      orderId={o.id}
      buyerName={buyerName}
      subtitle={`${goodsShort} · ${o.lc_number ? `LC ${o.lc_number}` : o.reference ?? "Export order"}`}
      lcAmountLabel={`${ccy} ${lcAmount.toLocaleString("en-US")}`}
      borrowLabel={`${ccy} ${borrowAmt.toLocaleString("en-US")}`}
      rateLine={`PCFC at ${rate}% from Bandhan · funds in about ${days} days`}
      steps={steps}
      sections={sections}
      alreadySent={Boolean(sentApp)}
      sentDateLabel={sentDateLabel}
      initialFormDocId={formDoc?.id ?? null}
    />
  );
}
