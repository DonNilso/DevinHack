"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ownedOrder, event } from "@/lib/orders";
import { checked, admin, session } from "@/lib/db";
import { failure } from "@/lib/forms";
import { stableId } from "@/lib/ids";
import { fillBandhan } from "@/lib/pdf";
import {
  bankRecipient,
  mailPack,
  notifyExporter,
  privatePdf,
} from "@/lib/delivery";
import { lcSchema } from "@/lib/lc";
import type { Result } from "@/components/action";
import { requireDemoWrites } from "@/lib/demo-policy";
import { invalidateWorkspaceCache } from "@/lib/cache";
export async function prepare(_: Result, f: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const { order: o, exp, client } = await ownedOrder(f.get("order"));
    if (
      o.status !== "recommended" ||
      !o.exporter_confirmed_at ||
      f.get("assumptions") !== "on"
    )
      throw new Error(
        "Confirm the recommended pack and form assumptions first.",
      );
    const bank = checked(
      await client
        .from("banks")
        .select("*")
        .eq("is_partner", true)
        .ilike("name", "%bandhan%")
        .single(),
    );
    if (!bank) throw new Error("Bandhan partner bank not configured.");
    const rec = checked(
      await client
        .from("recommendations")
        .select("*")
        .eq("order_id", o.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single(),
    );
    if (
      !rec ||
      !["packing_credit_inr", "pcfc"].includes(rec.recommended_product)
    )
      throw new Error(
        "The Bandhan packing-credit form does not apply to this product.",
      );
    const lc = lcSchema.parse(o.extracted_fields),
      get = (key: string) =>
        z.string().trim().min(1).max(120).parse(f.get(key)),
      account = get("account"),
      credit = get("credit"),
      advance = z.coerce.number().nonnegative().parse(f.get("advance")),
      margin = z.coerce.number().positive().max(100).parse(f.get("margin")),
      ies = z.enum(["yes", "no"]).parse(f.get("ies")) === "yes";
    const option = rec.options?.find(
        (v: { product: string }) => v.product === rec.recommended_product,
      ),
      ccy =
        rec.recommended_product === "packing_credit_inr" ? "INR" : lc.currency,
      fx =
        ccy === lc.currency ? 1 : z.number().positive().parse(option?.fx_inr),
      amount = Math.round(((lc.amount * margin) / 100 - advance) * fx);
    if (amount <= 0) throw new Error("The advance amount must be positive.");
    if (
      margin > Number(exp.packing_credit_margin_pct ?? 75) ||
      advance < Number(exp.advance_received_usd ?? 0)
    )
      throw new Error(
        "The requested advance exceeds the assessed pack. A new recommendation is required.",
      );
    const latestBuyer = checked(
      await client
        .from("screenings")
        .select("matches")
        .eq("order_id", o.id)
        .eq("subject_type", "buyer")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    );
    const leis = latestBuyer?.matches?.leis;
    const exact = Array.isArray(leis)
      ? leis.filter(
          (l) =>
            String(l.name).trim().toUpperCase() ===
            lc.buyer_name.trim().toUpperCase(),
        )
      : [];
    const document = checked(
      await client
        .from("documents")
        .select("id")
        .eq("order_id", o.id)
        .in("kind", ["lc", "contract"])
        .limit(1)
        .maybeSingle(),
    );
    if (!document)
      throw new Error("Original LC/contract is missing from this order.");
    const service = admin(),
      app = stableId(o.id, bank.id, "application"),
      doc = stableId(app, "form"),
      bucket = "order-files",
      storage_path = `${exp.id}/${o.id}/${doc}.pdf`;
    const existing = checked(
      await client
        .from("applications")
        .select("id")
        .eq("id", app)
        .maybeSingle(),
    );
    if (existing)
      throw new Error("A form already exists. Preview it before sending.");
    const bytes = await fillBandhan(
      {
        branch: get("branch"),
        account_no: account,
        iec_no: exp.iec_code,
        lei_no: exp.lei ?? "",
        dgft_uin: exp.dgft_uin ?? "N/A",
        exporter_name: lc.beneficiary_name,
        exporter_address: lc.beneficiary_address,
        currency_and_amount: `${ccy} ${amount}`,
        importer_name_address: `${lc.buyer_name}, ${lc.buyer_address}`,
        importer_lei:
          exact.length === 1 ? String(exact[0].lei) : "Not available",
        invoice_no_date: `${lc.invoice_number} ${lc.invoice_date ?? ""}`,
        invoice_value_incoterms: `${lc.currency} ${lc.amount} / ${lc.incoterms}`,
        goods_description: lc.goods,
        hs_code: lc.hs_code,
        port_of_loading: lc.port_loading,
        port_of_discharge_country: lc.port_discharge,
        country_of_origin: lc.origin,
        mode_of_shipment: get("mode"),
        expected_shipment_date: lc.shipment_date ?? "",
        licence_details: get("licence"),
        advance_payment: `${lc.currency} ${advance}`,
        end_use: `Purchase of raw materials, manufacturing and packing of ${lc.goods} for export under LC ${lc.lc_number}`,
        credit_account_no: credit,
        charges_debit_account: account,
        company_name_stamp: exp.legal_name,
      },
      ies,
    );
    checked(
      await service.storage.from(bucket).upload(storage_path, bytes, {
        contentType: "application/pdf",
        upsert: false,
      }),
    );
    checked(
      await service.from("documents").insert({
        id: doc,
        exporter_id: exp.id,
        order_id: o.id,
        kind: "filled_form",
        bucket,
        storage_path,
      }),
    );
    checked(
      await service.from("applications").insert({
        id: app,
        order_id: o.id,
        bank_id: bank.id,
        product: rec.recommended_product,
        amount,
        currency: ccy,
        form_document_id: doc,
        status: "draft",
      }),
    );
    await event(service, o.id, o.status, o.status, {
      action: "form_prepared",
      margin,
      advance,
      ies,
      currency: ccy,
    });
    redirect(`/orders/${o.id}`);
  } catch (e) {
    return failure(e);
  }
}
export async function deliver(_: Result, f: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const { order: o, exp, client } = await ownedOrder(f.get("order"));
    if (!o.exporter_confirmed_at || f.get("send") !== "on")
      throw new Error("Explicit exporter approval is required.");
    const app = checked(
      await client
        .from("applications")
        .select("*")
        .eq("id", z.uuid().parse(f.get("application")))
        .eq("order_id", o.id)
        .single(),
    );
    if (
      !app ||
      !["draft", "sent"].includes(app.status) ||
      !["applied", "recommended"].includes(o.status)
    )
      throw new Error("This pack is not available for dispatch.");
    const bank = checked(
      await client
        .from("banks")
        .select("*")
        .eq("id", app.bank_id)
        .eq("is_partner", true)
        .ilike("name", "%bandhan%")
        .single(),
    );
    if (!bank) throw new Error("Not an eligible partner bank.");
    const to = bankRecipient(bank.application_email),
      service = admin();
    if (app.status === "draft") {
      if (Date.now() - Date.parse(app.created_at) > 23 * 3600000)
        throw new Error(
          "Draft exceeds the email provider's retry window. Reconcile with the bank before dispatch.",
        );
      const docs =
          checked(
            await client.from("documents").select("*").eq("order_id", o.id),
          ) ?? [],
        form = docs.find(
          (d) => d.id === app.form_document_id && d.kind === "filled_form",
        ),
        lc = docs.find((d) => ["lc", "contract"].includes(d.kind));
      if (!form || !lc) throw new Error("Both PDF attachments are required.");
      const [a, b] = await Promise.all(
        [form, lc].map((d) => privatePdf(client, d, exp.id, o.id)),
      );
      const receipt = await mailPack(app.id, to, o.lc_number ?? o.id, a, b);
      checked(
        await service.from("messages").upsert(
          {
            id: stableId(app.id, "email"),
            order_id: o.id,
            channel: "email",
            direction: "outbound",
            sender_type: "exporter",
            ...receipt,
            parsed: { recipient: to, application_id: app.id },
          },
          { onConflict: "id" },
        ),
      );
      checked(
        await service
          .from("applications")
          .update({ status: "sent" })
          .eq("id", app.id)
          .eq("status", "draft")
          .select("id")
          .single(),
      );
    }
    if (o.status === "recommended") {
      checked(
        await service
          .from("orders")
          .update({ status: "applied" })
          .eq("id", o.id)
          .eq("status", "recommended")
          .select("id")
          .single(),
      );
      await event(service, o.id, "recommended", "applied", {
        action: "bank_email_sent",
        application_id: app.id,
      });
    }
    const logged = checked(
      await client
        .from("messages")
        .select("id")
        .eq("id", stableId(app.id, "imessage"))
        .maybeSingle(),
    );
    const channels = (
      exp.score_explanation as { notify_channels?: string[] } | null
    )?.notify_channels;
    const imessageEnabled = !channels || channels.includes("imessage");
    if (!logged && imessageEnabled) {
      const { user } = await session();
      const profile = checked(
        await client
          .from("profiles")
          .select("phone")
          .eq("id", user.id)
          .maybeSingle(),
      );
      try {
        await notifyExporter(
          app.id,
          o.id,
          profile?.phone ?? exp.phone ?? (user.phone_confirmed_at ? user.phone : null),
          `Your application for LC ${o.lc_number ?? o.id} was sent to ${bank.name}. Reference TP:${app.id}`,
        );
      } catch (e) {
        invalidateWorkspaceCache();
        return {
          error: `Bank email sent. Exporter notification pending: ${e instanceof Error ? e.message : "Inkbox failed"}`,
        };
      }
      invalidateWorkspaceCache();
    }
    redirect(`/orders/${o.id}`);
  } catch (e) {
    return failure(e);
  }
}
