"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ownedOrder, event } from "@/lib/orders";
import { session, admin, checked } from "@/lib/db";
import { failure } from "@/lib/forms";
import type { Result } from "@/components/action";
import { requireDemoWrites } from "@/lib/demo-policy";
export async function quoteDecision(_: Result, f: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const { client, order } = await ownedOrder(f.get("order"));
    const id = z.uuid().parse(f.get("quote")),
      decision = z.enum(["accepted", "declined"]).parse(f.get("decision"));
    const quote = checked(
      await client.from("quotes").select("*").eq("id", id).single(),
    );
    if (!quote || ["accepted", "declined", "expired"].includes(quote.status))
      throw new Error("Quote is not pending.");
    if (
      decision === "accepted" &&
      quote.valid_until &&
      String(quote.valid_until).slice(0, 10) <
        new Date().toISOString().slice(0, 10)
    )
      throw new Error("This quote has expired.");
    const app = checked(
      await client
        .from("applications")
        .select("*")
        .eq("id", quote.application_id)
        .eq("order_id", order.id)
        .eq("status", "quoted")
        .single(),
    );
    if (!app || order.status !== "quoted")
      throw new Error("Application is not awaiting a quote decision.");
    checked(
      await client
        .from("quotes")
        .update({ status: decision })
        .eq("id", id)
        .eq("status", quote.status)
        .select("id")
        .single(),
    );
    checked(
      await admin()
        .from("applications")
        .update({ status: decision })
        .eq("id", app.id)
        .eq("status", "quoted"),
    );
    await event(admin(), order.id, "quoted", "quoted", {
      action: `quote_${decision}`,
      quote_id: id,
      application_id: app.id,
    });
    redirect(`/inbox?order=${order.id}`);
  } catch (e) {
    return failure(e);
  }
}
export async function reply(_: Result, f: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const { client, role } = await session(),
      id = z.uuid().parse(f.get("order")),
      body = z.string().trim().min(1).max(6000).parse(f.get("body"));
    const order = checked(
      await client.from("orders").select("id,status").eq("id", id).single(),
    );
    if (!order) throw new Error("Order unavailable.");
    checked(
      await client.from("messages").insert({
        order_id: id,
        channel: "in_app",
        direction: "outbound",
        sender_type: role,
        subject: "Workspace note",
        body,
      }),
    );
    await event(admin(), id, order.status, order.status, {
      action: "workspace_note",
    });
    redirect(`/inbox?order=${id}`);
  } catch (e) {
    return failure(e);
  }
}
