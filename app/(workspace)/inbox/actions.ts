"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { admin } from "@/lib/db";
import { requireDemoWrites } from "@/lib/demo-policy";
import { invalidateWorkspaceCache } from "@/lib/cache";
import { failure } from "@/lib/forms";
import { ownedOrder } from "@/lib/orders";

export interface InboxSendState {
  ok?: boolean;
  error?: string;
  sentAt?: string;
}

export async function sendInboxNote(
  _: InboxSendState,
  form: FormData,
): Promise<InboxSendState> {
  try {
    requireDemoWrites();
    const orderId = z.uuid().parse(form.get("orderId"));
    const body = z.string().trim().min(1, "Write a message first.").max(4000).parse(form.get("body"));
    const { order, exp } = await ownedOrder(orderId);
    const service = admin();
    const ins = await service.from("messages").insert({
      order_id: order.id,
      channel: "in_app",
      direction: "outbound",
      sender_type: "exporter",
      subject: "Workspace note",
      body,
      parsed: {
        sender_name: exp.trade_name ?? exp.legal_name,
      },
    });
    if (ins.error) throw new Error(ins.error.message);
    invalidateWorkspaceCache();
    revalidatePath("/inbox");
    return { ok: true, sentAt: new Date().toISOString() };
  } catch (e) {
    const f = failure(e);
    return { error: f.error ?? "Could not send message." };
  }
}
