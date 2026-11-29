import { verifyWebhook } from "@inkbox/sdk";
import { exporterReply } from "@/lib/inbound";
export const maxDuration = 120;
export async function POST(req: Request) {
  const secret = process.env.INKBOX_WEBHOOK_SECRET;
  if (!secret) return new Response("Inkbox not configured", { status: 503 });
  const payload = await req.text();
  try {
    if (
      !verifyWebhook({
        payload,
        headers: Object.fromEntries(req.headers),
        secret,
      })
    ) {
      console.error("[inbound/imessage] Invalid webhook signature");
      return new Response("Invalid signature", { status: 401 });
    }
  } catch (err) {
    console.error("[inbound/imessage] Signature verification error:", err);
    return new Response("Invalid signature", { status: 401 });
  }
  try {
    const result = await exporterReply(JSON.parse(payload));
    console.log("[inbound/imessage] processed:", result);
    return Response.json({ result });
  } catch (err) {
    console.error("[inbound/imessage] processing failed:", err);
    return new Response("Message processing incomplete; retry delivery.", {
      status: 503,
    });
  }
}
