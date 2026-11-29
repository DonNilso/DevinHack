"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { admin, checked } from "@/lib/db";
import { requireDemoWrites } from "@/lib/demo-policy";
import { invalidateWorkspaceCache } from "@/lib/cache";
import { bankRecipient, mailPack, privatePdf } from "@/lib/delivery";
import { failure } from "@/lib/forms";
import { stableId } from "@/lib/ids";
import { event, ownedOrder } from "@/lib/orders";
import { fillBandhan } from "@/lib/pdf";

export interface ApplyActionState {
  ok?: boolean;
  error?: string;
  formDocId?: string;
}

export async function signAndSend(
  _: ApplyActionState,
  form: FormData,
): Promise<ApplyActionState> {
  try {
    requireDemoWrites();
    const orderId = z.uuid().parse(form.get("orderId"));
    const ieConfirmed = form.get("ie") === "on";
    if (!ieConfirmed) {
      return { error: "Confirm interest equalisation before sending." };
    }

    const { order: o, exp, client } = await ownedOrder(orderId);
    if (o.status !== "recommended") {
      return {
        error:
          "This order must be cleared and recommended before sending to a bank.",
      };
    }

    const bank = checked(
      await client
        .from("banks")
        .select("*")
        .eq("is_partner", true)
        .ilike("name", "%bandhan%")
        .limit(1)
        .maybeSingle(),
    );
    if (!bank) return { error: "Bandhan partner bank is not configured." };

    const rec = checked(
      await client
        .from("recommendations")
        .select("*")
        .eq("order_id", o.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    );

    const product = rec?.recommended_product;
    if (!rec || !["packing_credit_inr", "pcfc"].includes(product)) {
      return {
        error:
          "The Bandhan packing-credit form applies only to PCFC or INR packing credit.",
      };
    }

    const opts = Array.isArray(rec.options)
      ? (rec.options as Array<Record<string, unknown>>)
      : [];
    const opt = opts.find((x) => x.product === product) ?? opts[0];
    const ccy = product === "packing_credit_inr" ? "INR" : (o.currency ?? "USD");
    const fx =
      ccy === (o.currency ?? "USD")
        ? 1
        : typeof opt?.fx_inr === "number" && opt.fx_inr > 0
          ? opt.fx_inr
          : 83.4;
    const amount =
      ccy === "INR"
        ? typeof opt?.amount_inr === "number"
          ? Math.round(opt.amount_inr)
          : typeof opt?.max_amount === "number" && opt.currency === "INR"
            ? Math.round(opt.max_amount)
            : Math.round((Number(o.amount) || 0) * 0.75 * fx)
        : typeof opt?.amount_usd === "number"
          ? Math.round(opt.amount_usd)
          : typeof opt?.max_amount === "number"
            ? Math.round(opt.max_amount)
            : Math.round((Number(o.amount) || 0) * 0.75);

    const origDoc = checked(
      await client
        .from("documents")
        .select("id,filename,bucket,storage_path,kind")
        .eq("order_id", o.id)
        .in("kind", ["lc", "contract"])
        .limit(1)
        .maybeSingle(),
    );
    if (!origDoc) {
      return {
        error:
          "Upload the original LC or export contract PDF before sending to Bandhan.",
      };
    }

    const service = admin();
    const appId = stableId(o.id, bank.id, "application");
    const formDocId = stableId(appId, "form");
    const bucket = "order-files";
    const storagePath = `${exp.id}/${o.id}/${formDocId}.pdf`;

    const existingApp = checked(
      await client
        .from("applications")
        .select("id,status,form_document_id")
        .eq("id", appId)
        .maybeSingle(),
    );

    let resolvedFormDocId = existingApp?.form_document_id ?? formDocId;

    if (!existingApp) {
      const lcFields = (o.extracted_fields ?? {}) as Record<string, unknown>;
      const bytes = await fillBandhan(
        {
          branch: "Bandhan Bank, Tiruppur",
          account_no: "101800042731",
          iec_no: exp.iec_code ?? "",
          lei_no: exp.lei ?? "9845001SKE26TIRP0042",
          dgft_uin: exp.dgft_uin ?? "N/A",
          exporter_name: exp.legal_name,
          exporter_address: exp.address ?? "Tiruppur, Tamil Nadu",
          currency_and_amount: `${ccy} ${amount}`,
          importer_name_address: `${o.buyer_name ?? "Buyer"}${o.buyer_country ? `, ${o.buyer_country}` : ""}`,
          importer_lei: "Not available",
          invoice_no_date: o.reference ?? o.lc_number ?? "",
          invoice_value_incoterms: `${o.currency ?? "USD"} ${o.amount ?? 0} / ${o.incoterms ?? "CIF"}`,
          goods_description: o.goods_description ?? "Export goods",
          hs_code: String(lcFields.hs_code ?? "6109.10.00"),
          port_of_loading: o.port_of_loading ?? "Chennai Seaport, India",
          port_of_discharge_country:
            o.port_of_discharge ?? "Hamburg, Germany",
          country_of_origin: "India",
          mode_of_shipment: "Sea",
          expected_shipment_date: o.latest_shipment_date ?? "",
          licence_details: "N/A",
          advance_payment: `${o.currency ?? "USD"} 0`,
          credit_account_no: "101800042731",
          charges_debit_account: "101800042731",
          company_name_stamp: exp.legal_name,
          end_use: `Raw materials, manufacturing and packing for export under ${o.lc_number ?? o.reference ?? "export order"}`,
        },
        ieConfirmed,
      );

      const up = await service.storage
        .from(bucket)
        .upload(storagePath, bytes, {
          contentType: "application/pdf",
          upsert: true,
        });
      if (up.error) throw new Error(up.error.message);

      const docIns = await service.from("documents").upsert(
        {
          id: formDocId,
          order_id: o.id,
          exporter_id: exp.id,
          kind: "bandhan_form",
          filename: `bandhan-packing-credit-${o.reference ?? o.id.slice(0, 8)}.pdf`,
          bucket,
          storage_path: storagePath,
          mime_type: "application/pdf",
          size_bytes: bytes.byteLength,
        },
        { onConflict: "id" },
      );
      if (docIns.error) throw new Error(docIns.error.message);

      const appIns = await service.from("applications").insert({
        id: appId,
        order_id: o.id,
        bank_id: bank.id,
        product,
        amount,
        currency: ccy,
        form_document_id: formDocId,
        status: "draft",
      });
      if (appIns.error) throw new Error(appIns.error.message);
      resolvedFormDocId = formDocId;
    }

    const to = bankRecipient(bank.application_email);
    const docs =
      checked(
        await client
          .from("documents")
          .select("id,filename,bucket,storage_path,kind")
          .eq("order_id", o.id)
          .in("kind", ["bandhan_form", "lc", "contract"]),
      ) ?? [];

    const formRow = docs.find((d) => d.kind === "bandhan_form");
    if (!formRow) throw new Error("Bandhan form PDF is missing.");
    const formPdf = await privatePdf(client, formRow, exp.id, o.id);
    const origPdf = await privatePdf(client, origDoc, exp.id, o.id);

    const mail = await mailPack(
      appId,
      to,
      o.lc_number ?? o.reference ?? o.id.slice(0, 8),
      formPdf,
      origPdf,
    );

    const now = new Date().toISOString();
    await service
      .from("applications")
      .update({ status: "sent", sent_at: now })
      .eq("id", appId);

    await service
      .from("orders")
      .update({
        status: "applied",
        exporter_confirmed_at: o.exporter_confirmed_at ?? now,
      })
      .eq("id", o.id);

    const msgIns = await service.from("messages").insert({
      order_id: o.id,
      channel: "email",
      direction: "outbound",
      sender_type: "agent",
      subject: mail.subject,
      body: mail.body,
      external_id: mail.external_id,
      parsed: {
        application_id: appId,
        bank_id: bank.id,
        recipient: to,
        from: process.env.RESEND_FROM ?? "apply@tradepassport.dev",
      },
    });
    if (msgIns.error) {
      console.error("[apply] failed to log outbound email:", msgIns.error);
    }

    await event(client, o.id, o.status, "applied", {
      action: "application_sent",
      bank: bank.name,
      application_id: appId,
    });

    invalidateWorkspaceCache();
    revalidatePath("/");
    revalidatePath(`/orders/${o.id}/apply`);
    revalidatePath("/inbox");
    return { ok: true, formDocId: resolvedFormDocId };
  } catch (e) {
    const f = failure(e);
    return { error: f.error ?? "Could not send application." };
  }
}
