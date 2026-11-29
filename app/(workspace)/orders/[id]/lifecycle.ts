"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ownedOrder, event } from "@/lib/orders";
import { requireRole, checked, admin } from "@/lib/db";
import { advanceTo } from "@/lib/tracker";
import { failure } from "@/lib/forms";
import type { Result } from "@/components/action";
import { requireDemoWrites } from "@/lib/demo-policy";
export async function advance(_: Result, f: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const { order: o, client } = await ownedOrder(f.get("order")),
      to = advanceTo[o.status];
    if (!to || o.status !== f.get("from"))
      throw new Error("This order has changed; refresh before advancing.");
    const app = checked(
      await client
        .from("applications")
        .select("id")
        .eq("order_id", o.id)
        .eq("status", "accepted")
        .limit(1)
        .single(),
    );
    if (!app) throw new Error("Accept a bank quote before advancing.");
    const service = admin();
    checked(
      await service
        .from("orders")
        .update({ status: to })
        .eq("id", o.id)
        .eq("status", o.status)
        .select("id")
        .single(),
    );
    await event(service, o.id, o.status, to, {
      action: "demo_advance",
      application_id: app.id,
    });
    redirect(`/orders/${o.id}`);
  } catch (e) {
    return failure(e);
  }
}
export async function addDocument(_: Result, f: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const { exp, order: o, client } = await ownedOrder(f.get("order")),
      file = f.get("file"),
      kind = z
        .enum([
          "lc",
          "contract",
          "commercial_invoice",
          "shipping_document",
          "ecgc_cover",
        ])
        .parse(f.get("kind"));
    if (!(file instanceof File) || file.size > 3 * 1024 * 1024)
      throw new Error("Choose a PDF up to 3 MiB.");
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.subarray(0, 5).toString() !== "%PDF-")
      throw new Error("Only PDF content is accepted.");
    if (["lc", "contract"].includes(kind)) {
      const orig = checked(
        await client
          .from("documents")
          .select("id")
          .eq("order_id", o.id)
          .in("kind", ["lc", "contract"])
          .limit(1)
          .maybeSingle(),
      );
      if (orig || o.exporter_confirmed_at)
        throw new Error(
          "The original evidence cannot be replaced after upload or confirmation.",
        );
    }
    const bucket = "order-files",
      storage_path = `${exp.id}/${o.id}/${crypto.randomUUID()}.pdf`;
    checked(
      await client.storage
        .from(bucket)
        .upload(storage_path, bytes, { contentType: "application/pdf" }),
    );
    checked(
      await client.from("documents").insert({
        exporter_id: exp.id,
        order_id: o.id,
        kind,
        bucket,
        storage_path,
      }),
    );
    await event(admin(), o.id, o.status, o.status, {
      action: "document_added",
      kind,
    });
    redirect(`/orders/${o.id}`);
  } catch (e) {
    return failure(e);
  }
}
export async function bankQuote(_: Result, f: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const { client, bankId } = await requireRole("bank"),
      app = checked(
        await client
          .from("applications")
          .select("*")
          .eq("id", z.uuid().parse(f.get("application")))
          .eq("bank_id", bankId)
          .eq("status", "sent")
          .single(),
      );
    if (!app) throw new Error("No sent application for your bank.");
    const terms = z
      .object({
        rate_pct: z.coerce.number().min(0).max(100),
        amount: z.coerce.number().positive(),
        tenor_days: z.coerce.number().int().positive(),
        fees: z.coerce.number().nonnegative(),
        valid_until: z.iso.date(),
      })
      .parse(Object.fromEntries(f));
    if (terms.valid_until < new Date().toISOString().slice(0, 10))
      throw new Error("Quote validity is in the past.");
    checked(
      await client.from("quotes").insert({
        application_id: app.id,
        bank_id: app.bank_id,
        order_id: app.order_id,
        currency: app.currency,
        ...terms,
      }),
    );
    const service = admin();
    checked(
      await service
        .from("applications")
        .update({ status: "quoted" })
        .eq("id", app.id)
        .eq("status", "sent"),
    );
    checked(
      await service
        .from("orders")
        .update({ status: "quoted" })
        .eq("id", app.order_id)
        .eq("status", "applied"),
    );
    await event(service, app.order_id, "applied", "quoted", {
      action: "bank_quote",
      application_id: app.id,
    });
    redirect(`/inbox?order=${app.order_id}`);
  } catch (e) {
    return failure(e);
  }
}
