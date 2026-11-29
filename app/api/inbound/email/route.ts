import { Resend } from "resend";
import { bankReply } from "@/lib/inbound";
export const maxDuration = 120;
export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET,
    key = process.env.RESEND_API_KEY;
  if (!secret || !key)
    return new Response("Resend not configured", { status: 503 });
  const body = await req.text(),
    resend = new Resend(key);
  let ev;
  try {
    ev = resend.webhooks.verify({
      payload: body,
      headers: {
        id: req.headers.get("svix-id") ?? "",
        timestamp: req.headers.get("svix-timestamp") ?? "",
        signature: req.headers.get("svix-signature") ?? "",
      },
      webhookSecret: secret,
    });
  } catch {
    return new Response("Invalid signature", { status: 401 });
  }
  if (ev.type !== "email.received") return new Response(null, { status: 204 });
  try {
    const { data, error } = await resend.emails.receiving.get(ev.data.email_id);
    if (error || !data) throw new Error("Resend content unavailable");
    return Response.json({ result: await bankReply(data) });
  } catch {
    return new Response("Reply processing incomplete; retry delivery.", {
      status: 503,
    });
  }
}
