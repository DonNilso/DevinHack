import { session, checked } from "@/lib/db";
import { z } from "zod";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const { client } = await session();
  const d = checked(
    await client.from("documents").select("*").eq("id", id).maybeSingle(),
  );
  if (!d || !["order-files", "exporter-files"].includes(d.bucket))
    return new Response(null, { status: 404 });
  const { data, error } = await client.storage
    .from(d.bucket)
    .download(d.storage_path);
  if (error || !data)
    return new Response("Document not available", { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="trade-document.pdf"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
