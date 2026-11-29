import { z } from "zod";
import { bandhanDraft, bandhanFilename } from "@/lib/application-form";
import { getOrderDossierData } from "@/lib/cache";
import { session } from "@/lib/db";
import { pdfHeaders } from "@/lib/delivery";
import { fillBandhan } from "@/lib/pdf";

/** Unsigned Bandhan form filled on demand, so it is available before the application is sent. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const { role } = await session();
  const data = await getOrderDossierData(id, role);
  if (!data?.exp) return new Response(null, { status: 404 });
  const draft = bandhanDraft(data.order, data.exp, data.recommendation);
  if (!draft)
    return new Response(
      "The Bandhan packing-credit form applies only to PCFC or INR packing credit.",
      { status: 409 },
    );
  const query = new URL(req.url).searchParams;
  let bytes: Buffer;
  try {
    bytes = await fillBandhan(draft.values, query.get("ie") === "1");
  } catch (e) {
    return new Response(
      e instanceof Error ? e.message : "Could not fill the form.",
      { status: 422 },
    );
  }
  return new Response(new Uint8Array(bytes), {
    headers: pdfHeaders(bandhanFilename(data.order), query.has("download")),
  });
}
