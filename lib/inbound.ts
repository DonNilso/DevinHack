import "server-only";
import { z } from "zod";
import { evaluate } from "./ai";
import { invalidateWorkspaceCache } from "./cache";
import { admin, checked } from "./db";
import { stableId } from "./ids";
import { bankRecipient } from "./delivery";
export const appReference = (s: string) =>
  s.match(/\[TP:([0-9a-f-]{36})\]/i)?.[1]?.toLowerCase();
export async function bankReply(email: unknown) {
  const e = z
    .object({
      id: z.string(),
      from: z.string(),
      subject: z.string(),
      text: z.string().nullable(),
      html: z.string().nullable(),
      authentication: z.object({ dmarc: z.string() }).optional().nullable(),
    })
    .parse(email);
  const aid = appReference(e.subject);
  if (!aid || !z.uuid().safeParse(aid).success)
    return "No application reference";
  const service = admin(),
    a = checked(
      await service
        .from("applications")
        .select("*")
        .eq("id", aid)
        .maybeSingle(),
    );
  if (!a) return "Unknown application";
  const bank = checked(
    await service
      .from("banks")
      .select("*")
      .eq("id", a.bank_id)
      .eq("is_partner", true)
      .single(),
  );
  if (!bank) throw new Error("No partner bank.");
  if (
    e.authentication?.dmarc !== "pass" ||
    (e.from.match(/<([^<>]+)>$/)?.[1] ?? e.from).trim().toLowerCase() !==
      bankRecipient(bank.application_email)
  )
    return "Unverified sender";
  const id = stableId("inbound-email", e.id),
    prior = checked(
      await service
        .from("messages")
        .select("parsed")
        .eq("id", id)
        .maybeSingle(),
    );
  if (prior?.parsed?.processed) return "Already processed";
  const body = (e.text || e.html?.replace(/<[^>]+>/g, " ") || "").slice(
    0,
    48000,
  );
  checked(
    await service.from("messages").upsert(
      {
        id,
        order_id: a.order_id,
        channel: "email",
        direction: "inbound",
        sender_type: "bank",
        external_id: e.id,
        subject: e.subject,
        body,
        parsed: { application_id: aid },
      },
      { onConflict: "id", ignoreDuplicates: true },
    ),
  );
  if (!["sent", "quoted"].includes(a.status)) {
    if (a.status === "draft")
      throw new Error("Application dispatch not yet recorded.");
    return "Thread updated";
  }
  const parsed = await evaluate(
    z.object({
      is_quote: z.boolean(),
      currency: z.string().nullable(),
      rate_pct: z.number().min(0).max(100).nullable(),
      amount: z.number().positive().nullable(),
      tenor_days: z.int().positive().nullable(),
      fees: z.number().nonnegative().nullable(),
      valid_until: z.iso.date().nullable(),
      action_items: z.array(z.string()).max(6),
    }),
    "Read only the bank's current reply, not quoted thread history. Extract an explicit offer in the application's currency, do not infer missing terms. Fees are an absolute amount, not percent. Extract requested documents/deadlines separately.",
    { subject: e.subject, body, application_currency: a.currency },
  );
  const complete =
    parsed.is_quote &&
    parsed.rate_pct !== null &&
    parsed.amount !== null &&
    parsed.tenor_days !== null &&
    parsed.currency === a.currency &&
    parsed.valid_until !== null &&
    parsed.fees !== null;
  if (complete) {
    const { rate_pct, amount, tenor_days, fees, valid_until } = parsed;
    checked(
      await service.from("quotes").upsert(
        {
          id: stableId(id, "quote"),
          application_id: aid,
          bank_id: a.bank_id,
          order_id: a.order_id,
          currency: a.currency,
          source_message_id: id,
          rate_pct,
          amount,
          tenor_days,
          fees,
          valid_until,
        },
        { onConflict: "id", ignoreDuplicates: true },
      ),
    );
    checked(
      await service
        .from("applications")
        .update({ status: "quoted" })
        .eq("id", aid)
        .eq("status", "sent"),
    );
    checked(
      await service
        .from("orders")
        .update({ status: "quoted" })
        .eq("id", a.order_id)
        .eq("status", "applied"),
    );
  }
  const status = checked(
    await service.from("orders").select("status").eq("id", a.order_id).single(),
  )?.status;
  checked(
    await service.from("order_events").insert({
      order_id: a.order_id,
      event_type: complete ? "quote_received" : "bank_reply",
      from_status: complete ? "applied" : status,
      to_status: status,
      payload: {
        action: complete ? "quote_received" : "bank_reply",
        message_id: id,
      },
    }),
  );
  checked(
    await service
      .from("messages")
      .update({
        parsed: {
          ...parsed,
          processed: true,
          application_id: aid,
          quote_created: complete,
        },
      })
      .eq("id", id),
  );
  invalidateWorkspaceCache();
  return complete ? "Quote recorded" : "Reply recorded";
}
export async function exporterReply(payload: unknown) {
  const e = z
    .object({ event_type: z.string(), data: z.unknown() })
    .parse(payload);
  if (e.event_type !== "imessage.received") return "Ignored event";
  const { message: m } = z
    .object({
      message: z.object({
        id: z.string(),
        conversation_id: z.string(),
        direction: z.literal("inbound"),
        remote_number: z.string(),
        content: z.string().nullable(),
        is_group: z.boolean(),
        reply_to_message_id: z.string().nullable().optional(),
      }),
    })
    .parse(e.data);
  if (m.is_group) return "Unmatched group";
  const service = admin();
  let query = service
    .from("messages")
    .select("order_id,parsed,external_id")
    .eq("channel", "imessage")
    .eq("direction", "outbound")
    .contains("parsed", {
      conversation_id: m.conversation_id,
      recipient: m.remote_number,
    });
  if (m.reply_to_message_id)
    query = query.eq("external_id", m.reply_to_message_id);
  const ref = m.content?.match(/TP:([0-9a-f-]{36})/i)?.[1];
  if (ref) query = query.contains("parsed", { application_id: ref });
  const ids = [...new Set((checked(await query) ?? []).map((v) => v.order_id))];
  if (ids.length !== 1) return "Ambiguous or unknown order";
  const id = stableId("inbound-imessage", m.id),
    o = checked(
      await service.from("orders").select("status").eq("id", ids[0]).single(),
    );
  checked(
    await service.from("messages").upsert(
      {
        id,
        order_id: ids[0],
        channel: "imessage",
        direction: "inbound",
        sender_type: "exporter",
        body: m.content ?? "[Media message]",
        external_id: m.id,
        parsed: { conversation_id: m.conversation_id },
      },
      { onConflict: "id", ignoreDuplicates: true },
    ),
  );
  checked(
    await service.from("order_events").insert({
      order_id: ids[0],
      event_type: "exporter_imessage",
      from_status: o?.status,
      to_status: o?.status,
      payload: { action: "exporter_imessage", message_id: id },
    }),
  );
  invalidateWorkspaceCache();
  return "Reply recorded";
}
