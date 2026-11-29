import "server-only";
import { Resend } from "resend";
import { z } from "zod";
import { env } from "./config";
import type { db } from "./db";
import { admin } from "./supabase";
import { stableId } from "./ids";
function checked<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}
export async function privatePdf(
  client: Awaited<ReturnType<typeof db>>,
  doc: Record<string, string>,
  exp: string,
  order: string,
) {
  if (
    doc.bucket !== "order-files" ||
    !doc.storage_path.startsWith(`${exp}/${order}/`) ||
    doc.storage_path.includes("..")
  )
    throw new Error("Document is outside the order's private storage path.");
  const blob = checked(
    await client.storage.from(doc.bucket).download(doc.storage_path),
  );
  if (!blob) throw new Error("PDF unavailable.");
  return Buffer.from(await blob.arrayBuffer());
}
export function bankRecipient(value: unknown) {
  const email = z.email().parse(value).toLowerCase();
  if (
    !env("BANK_RECIPIENT_ALLOWLIST")
      .toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .includes(email)
  )
    throw new Error(
      "Partner bank address is not on the controlled demo inbox allowlist.",
    );
  return email;
}
export async function mailPack(
  app: string,
  to: string,
  lc: string,
  form: Buffer,
  original: Buffer,
) {
  const subject = `Packing credit application [TP:${app}]`,
    body = `Please review the attached unsigned application and export document for LC ${lc}. Reply with your quote and retain the application reference.`;
  const r = await new Resend(env("RESEND_API_KEY")).emails.send(
    {
      from: env("RESEND_FROM"),
      to,
      replyTo: env("RESEND_REPLY_TO"),
      subject,
      text: body,
      attachments: [
        { filename: "packing-credit.pdf", content: form },
        { filename: "export-order.pdf", content: original },
      ],
    },
    { idempotencyKey: `pack/${app}` },
  );
  if (r.error || !r.data?.id)
    throw new Error(
      `Bank email not confirmed: ${r.error?.message ?? "no provider receipt"}`,
    );
  return { subject, body, external_id: r.data.id };
}
export async function replyToImessage(params: {
  conversationId: string;
  body: string;
  idempotencyKey: string;
  agentIdentityId?: string | null;
}) {
  const text = params.body.trim().slice(0, 4000);
  if (!text) throw new Error("iMessage text cannot be empty.");
  const url = new URL("https://inkbox.ai/api/v1/imessage/messages");
  const identityId =
    params.agentIdentityId ?? process.env.INKBOX_AGENT_IDENTITY_ID;
  if (identityId) url.searchParams.set("agent_identity_id", identityId);
  const r = await fetch(url, {
    method: "POST",
    headers: {
      "X-API-Key": env("INKBOX_API_KEY"),
      "Content-Type": "application/json",
      "Idempotency-Key": params.idempotencyKey,
      Prefer: "idempotency-replay",
    },
    body: JSON.stringify({
      conversation_id: params.conversationId,
      text,
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) {
    const detail = await r.text().catch(() => "");
    throw new Error(
      `iMessage reply not confirmed (Inkbox ${r.status}): ${detail.slice(0, 300)}`,
    );
  }
  const raw = await r.json();
  const v = z
    .object({ id: z.string(), conversation_id: z.string() })
    .parse(raw?.message ?? raw);
  return { ...v, text };
}
export async function sendImessage(
  to: string,
  body: string,
  idempotencyKey: string,
) {
  const phone = z
    .string()
    .regex(
      /^\+[1-9]\d{7,14}$/,
      "A verified E.164 exporter phone number is required.",
    )
    .parse(to);
  const text = body.trim().slice(0, 4000);
  if (!text) throw new Error("iMessage text cannot be empty.");
  const r = await fetch("https://inkbox.ai/api/v1/imessage/messages", {
    method: "POST",
    headers: {
      "X-API-Key": env("INKBOX_API_KEY"),
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
      Prefer: "idempotency-replay",
    },
    body: JSON.stringify({ to: phone, text }),
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok)
    throw new Error(
      `iMessage not confirmed (Inkbox ${r.status}). Check identity, line and recipient opt-in.`,
    );
  const raw = await r.json();
  const v = z
    .object({ id: z.string(), conversation_id: z.string() })
    .parse(raw?.message ?? raw);
  return { ...v, phone, text };
}
export async function notifyExporter(
  app: string,
  order: string,
  to: string,
  body: string,
) {
  const v = await sendImessage(to, body, `notice-${app}`);
  checked(
    await admin()
      .from("messages")
      .upsert(
        {
          id: stableId(app, "imessage"),
          order_id: order,
          channel: "imessage",
          direction: "outbound",
          sender_type: "agent",
          subject: "Application sent",
          body: v.text,
          external_id: v.id,
          parsed: {
            conversation_id: v.conversation_id,
            application_id: app,
            recipient: v.phone,
          },
        },
        { onConflict: "id" },
      ),
  );
}
export function pdfHeaders(filename: string, download: boolean) {
  const safe = filename.replace(/[^\w.-]+/g, "-") || "document.pdf";
  return {
    "Content-Type": "application/pdf",
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safe}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
}
