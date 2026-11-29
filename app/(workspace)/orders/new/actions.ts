"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { myExporter, db, checked, admin } from "@/lib/db";
import { ownedOrder, event } from "@/lib/orders";
import { lcSchema, discrepancies } from "@/lib/lc";
import { evaluate } from "@/lib/ai";
import { leiLookup, screen } from "@/lib/providers";
import { failure } from "@/lib/forms";
import type { Result } from "@/components/action";
import { requireDemoWrites } from "@/lib/demo-policy";
import { compareOptions } from "../[id]/recommend";
export async function upload(_: Result, form: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const exp = await myExporter();
    if (!exp) throw new Error("Complete onboarding first.");
    const client = await db(),
      kind = z.enum(["lc", "contract"]).parse(form.get("kind")),
      pdf = form.get("file");
    if (!(pdf instanceof File) || !pdf.size || pdf.size > 3 * 1024 * 1024)
      throw new Error("Select a PDF up to 3 MiB.");
    const bytes = Buffer.from(await pdf.arrayBuffer());
    if (bytes.subarray(0, 5).toString() !== "%PDF-")
      throw new Error("The file is not a PDF.");
    const id = crypto.randomUUID(),
      storage_path = `${exp.id}/${id}/${crypto.randomUUID()}.pdf`,
      bucket = "order-files";
    const lc = await evaluate(
      lcSchema,
      "Extract MT700 fields faithfully. Preserve spelling. Use empty strings or null for absent optional facts. Put other MT700 tags in extra_mt700. confidence is 0–1. Do not treat missing optional fields as mismatches.",
      { kind },
      bytes,
    );
    checked(
      await client.from("orders").insert({
        id,
        exporter_id: exp.id,
        status: "uploaded",
        lc_number: lc.lc_number,
        buyer_name: lc.buyer_name,
        currency: lc.currency,
        amount: lc.amount,
        extracted_fields: lc,
        extraction_confidence: lc.confidence,
        discrepancies: discrepancies(lc, {
          legal_name: exp.legal_name,
          iec_code: exp.iec_code,
        }),
      }),
    );
    checked(
      await client.storage
        .from(bucket)
        .upload(storage_path, bytes, { contentType: "application/pdf" }),
    );
    checked(
      await client.from("documents").insert({
        exporter_id: exp.id,
        order_id: id,
        kind,
        bucket,
        storage_path,
      }),
    );
    await event(admin(), id, null, "uploaded", {
      action: "document_extracted",
      kind,
    });
    try {
      await screenOrder(id);
      await compareOptions(id);
    } catch (e) {
      const detail = failure(e);
      return {
        error: `Order ${id} is saved. Open Orders to retry the incomplete checks: ${detail.error}`,
      };
    }
    redirect(`/orders/${id}`);
  } catch (e) {
    return failure(e);
  }
}
export async function createManual(_: Result, form: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const exp = await myExporter();
    if (!exp) throw new Error("Complete onboarding first.");
    const client = await db();
    const kind = z.enum(["lc", "contract"]).parse(form.get("kind"));
    const str = (k: string) => String(form.get(k) ?? "").trim();
    const optDate = (k: string) => {
      const v = str(k);
      return v ? z.iso.date().parse(v) : null;
    };
    const lc = lcSchema.parse({
      lc_number: z
        .string()
        .min(1, "Enter an LC or contract reference.")
        .parse(str("lc_number")),
      buyer_name: z
        .string()
        .min(1, "Enter the buyer name.")
        .parse(str("buyer_name")),
      buyer_address: str("buyer_address"),
      beneficiary_name: str("beneficiary_name") || exp.legal_name,
      beneficiary_address: exp.address ?? "",
      issuing_bank: str("issuing_bank"),
      advising_bank: str("advising_bank"),
      currency: z
        .string()
        .regex(/^[A-Z]{3}$/, "Select a 3-letter currency.")
        .parse(str("currency").toUpperCase()),
      amount: z.coerce
        .number()
        .positive("Enter a positive order amount.")
        .parse(form.get("amount")),
      expiry_date: optDate("expiry_date"),
      shipment_date: optDate("shipment_date"),
      iec_in_47a: str("iec_in_47a"),
      invoice_number: str("invoice_number"),
      invoice_date: null,
      incoterms: str("incoterms"),
      goods: str("goods"),
      hs_code: str("hs_code"),
      port_loading: str("port_loading"),
      port_discharge: str("port_discharge"),
      origin: "INDIA",
      documents_required: [],
      extra_mt700: [],
      confidence: 1,
      discrepancies: [],
    });
    const id = crypto.randomUUID();
    checked(
      await client.from("orders").insert({
        id,
        exporter_id: exp.id,
        doc_type: kind,
        status: "uploaded",
        lc_number: lc.lc_number,
        buyer_name: lc.buyer_name,
        currency: lc.currency,
        amount: lc.amount,
        extracted_fields: lc,
        extraction_confidence: 1,
        discrepancies: discrepancies(lc, {
          legal_name: exp.legal_name,
          iec_code: exp.iec_code,
        }),
      }),
    );
    await event(admin(), id, null, "uploaded", {
      action: "manual_entry",
      kind,
    });
    try {
      await screenOrder(id);
      await compareOptions(id);
    } catch (e) {
      const detail = failure(e);
      return {
        error: `Order ${id} is saved. Open Orders to retry the incomplete checks: ${detail.error}`,
      };
    }
    redirect(`/orders/${id}`);
  } catch (e) {
    return failure(e);
  }
}
export async function screenParties(
  _: Result,
  form: FormData,
): Promise<Result> {
  try {
    const id = await screenOrder(form.get("order"));
    redirect(`/orders/${id}`);
  } catch (e) {
    return failure(e);
  }
}
async function screenOrder(id: unknown) {
  requireDemoWrites();
  const { order, exp } = await ownedOrder(id);
  if (order.status !== "uploaded")
    throw new Error("Only uploaded orders can be screened here.");
  const lc = lcSchema.parse(order.extracted_fields),
    service = admin();
  const parties = [
    ["buyer", lc.buyer_name],
    ["issuing_bank", lc.issuing_bank],
    ["advising_bank", lc.advising_bank],
  ].filter(([, name]) => name);
  const rows = await Promise.all(
    parties.map(async ([subject_type, subject_name]) => {
      const [s, leis] = await Promise.all([
        screen(subject_name),
        leiLookup(subject_name),
      ]);
      return {
        exporter_id: exp.id,
        order_id: order.id,
        subject_type,
        subject_name,
        provider: "opensanctions",
        result: s.result,
        matches: { sanctions: s.matches, leis },
      };
    }),
  );
  if (!rows.length) throw new Error("No named counterparties to screen.");
  checked(await service.from("screenings").insert(rows));
  await event(service, order.id, "uploaded", "uploaded", {
    action: "screened_parties",
    count: rows.length,
  });
  return order.id as string;
}
