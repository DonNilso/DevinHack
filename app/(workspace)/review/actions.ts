"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checked, requireRole, admin } from "@/lib/db";
import { event, ownedOrder } from "@/lib/orders";
import { failure } from "@/lib/forms";
import type { Result } from "@/components/action";
import { requireDemoWrites } from "@/lib/demo-policy";
export async function decide(_: Result, data: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const { client, user } = await requireRole("analyst"),
      id = z.uuid().parse(data.get("review")),
      status = z
        .enum(["approved", "edited", "returned"])
        .parse(data.get("decision"));
    const review = checked(
      await client
        .from("reviews")
        .select("*")
        .eq("id", id)
        .eq("status", "pending")
        .single(),
    );
    if (!review) throw new Error("No pending review.");
    const o = checked(
      await client
        .from("orders")
        .select("*")
        .eq("id", review.order_id)
        .eq("status", "in_review")
        .in("risk_level", ["medium", "high"])
        .single(),
    );
    if (!o) throw new Error("Not a flagged pack.");
    const notes = z.string().trim().max(3000).parse(data.get("notes"));
    if (status !== "approved" && !notes)
      throw new Error("Explain the correction or return.");
    const edits: Record<string, string> = {};
    if (status === "edited") {
      for (const key of [
        "beneficiary_name",
        "beneficiary_address",
        "iec_in_47a",
        "hs_code",
        "goods",
      ]) {
        const val = z.string().max(2600).parse(data.get(key));
        if (val !== (o.extracted_fields?.[key] ?? "")) edits[key] = val;
      }
      if (!Object.keys(edits).length)
        throw new Error("Change at least one extracted field.");
      checked(
        await client
          .from("orders")
          .update({ extracted_fields: { ...o.extracted_fields, ...edits } })
          .eq("id", o.id)
          .eq("status", "in_review")
          .select("id")
          .single(),
      );
    }
    checked(
      await client
        .from("reviews")
        .update({ status, notes, edits })
        .eq("id", id)
        .eq("status", "pending")
        .select("id")
        .single(),
    );
    const next = status === "returned" ? "returned" : "recommended",
      service = admin();
    const current = checked(
      await client.from("orders").select("status").eq("id", o.id).single(),
    );
    if (current?.status === "in_review")
      checked(
        await service
          .from("orders")
          .update({ status: next })
          .eq("id", o.id)
          .eq("status", "in_review")
          .select("id")
          .single(),
      );
    await event(service, o.id, "in_review", next, {
      action: `review_${status}`,
      analyst: user.id,
      notes,
      edits,
    });
    checked(
      await service.from("messages").insert({
        order_id: o.id,
        channel: "in_app",
        direction: "inbound",
        sender_type: "analyst",
        subject: `Pack ${status}`,
        body: notes || "The analyst approved your financing pack.",
      }),
    );
    redirect("/review");
  } catch (e) {
    return failure(e);
  }
}
export async function confirm(_: Result, data: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const { client, order } = await ownedOrder(data.get("order"));
    if (
      data.get("ack") !== "on" ||
      order.status !== "recommended" ||
      order.exporter_confirmed_at
    )
      throw new Error("Review and confirm a recommended, unconfirmed pack.");
    checked(
      await client
        .from("orders")
        .update({ exporter_confirmed_at: new Date().toISOString() })
        .eq("id", order.id)
        .eq("status", "recommended")
        .is("exporter_confirmed_at", null)
        .select("id")
        .single(),
    );
    await event(admin(), order.id, "recommended", "recommended", {
      action: "exporter_confirmed",
    });
    redirect(`/orders/${order.id}`);
  } catch (e) {
    return failure(e);
  }
}
