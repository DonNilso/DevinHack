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
    )
      return new Response("Invalid signature", { status: 401 });
  } catch {
    return new Response("Invalid signature", { status: 401 });
  }
  try {
    return Response.json({ result: await exporterReply(JSON.parse(payload)) });
  } catch {
    return new Response("Message processing incomplete; retry delivery.", {
      status: 503,
    });
  }
}
