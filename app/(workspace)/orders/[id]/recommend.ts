"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { evaluate } from "@/lib/ai";
import { ownedOrder, event } from "@/lib/orders";
import { lcSchema } from "@/lib/lc";
import { admin, checked } from "@/lib/db";
import { products, riskFloor } from "@/lib/risk";
import { normalize } from "@/lib/identity";
import { stableId } from "@/lib/ids";
import { failure } from "@/lib/forms";
import type { Result } from "@/components/action";
import { requireDemoWrites } from "@/lib/demo-policy";
const schema = z.object({
  options: z
    .array(
      z.object({
        product: z.enum(products),
        estimated_rate_pct: z.number().nonnegative(),
        amount: z.number().positive(),
        currency: z.string(),
        speed: z.string(),
        documents: z.array(z.string()),
        suitability: z.string(),
      }),
    )
    .length(4),
  recommended_product: z.enum(products),
  rationale: z.string(),
  checklist: z.array(
    z.object({
      document: z.string(),
      present: z.boolean(),
      evidence: z.string(),
    }),
  ),
  risk_level: z.enum(["low", "medium", "high"]),
  risk_flags: z.array(z.string()),
});
export async function recommend(_: Result, f: FormData): Promise<Result> {
  try {
    const id = await compareOptions(f.get("order"));
    redirect(`/orders/${id}`);
  } catch (e) {
    return failure(e);
  }
}
export async function compareOptions(id: unknown) {
  requireDemoWrites();
  const { exp, order, client } = await ownedOrder(id);
  if (order.status !== "uploaded") throw new Error("Order already routed.");
  const lc = lcSchema.parse(order.extracted_fields);
  const [screens, docs, history, sources] = await Promise.all([
    client
      .from("screenings")
      .select("*")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false }),
    client
      .from("documents")
      .select("kind")
      .eq("exporter_id", exp.id)
      .or(`order_id.eq.${order.id},order_id.is.null`),
    client
      .from("orders")
      .select("*")
      .eq("exporter_id", exp.id)
      .neq("id", order.id)
      .not("status", "in", "(uploaded,cancelled,returned)"),
    client
      .from("data_sources")
      .select("summary")
      .eq("exporter_id", exp.id)
      .eq("kind", "accounting"),
  ]).then((r) => r.map((x) => checked(x) ?? []));
  const parties = [
    ["buyer", lc.buyer_name],
    ["issuing_bank", lc.issuing_bank],
    ["advising_bank", lc.advising_bank],
  ].filter(([, name]) => !!name);
  const results = parties.map(
    ([type, name]) =>
      screens.find(
        (s) =>
          s.subject_type === type &&
          normalize(s.subject_name) === normalize(name),
      )?.result,
  );
  if (results.some((x) => !x) || !parties.length)
    throw new Error(
      "Complete all counterparty checks before requesting options.",
    );
  let fx = 1,
    fxDate = new Date().toISOString().slice(0, 10);
  if (lc.currency !== "INR") {
    const r = await fetch(
      `https://api.frankfurter.dev/v1/latest?base=${lc.currency}&symbols=INR`,
      { signal: AbortSignal.timeout(10000) },
    );
    if (!r.ok) throw new Error("Live INR exchange rate unavailable.");
    const v = z
      .object({
        date: z.iso.date(),
        rates: z.object({ INR: z.number().positive() }),
      })
      .parse(await r.json());
    fx = v.rates.INR;
    fxDate = v.date;
  }
  const margin = z.coerce
      .number()
      .positive()
      .max(100)
      .parse(exp.packing_credit_margin_pct ?? 75),
    advance = Math.max(
      0,
      Math.round(
        (lc.amount * margin) / 100 - Number(exp.advance_received_usd ?? 0),
      ),
    );
  const choice = await evaluate(
    schema,
    "Compare all four distinct products. Quote indicative estimates, not promises. INR packing credit must be in INR. Use the supplied advance and FX. Treat TReDS eligibility and ECGC cover as conditional unless evidenced. Checklist entries may be present only with supplied evidence.",
    { lc, margin, advance, fx, fxDate, documents: docs, accounting: sources },
  );
  if (new Set(choice.options.map((o) => o.product)).size !== 4)
    throw new Error("Incomplete product comparison. Retry recommendation.");
  const flags = riskFloor({
    kyc: exp.kyc_status,
    expires: exp.kyc_expires_at,
    sanctions: exp.sanctions_status,
    partyResults: results,
    confidence: lc.confidence,
    discrepancies: order.discrepancies ?? [],
    requestedInr: advance * fx,
    remainingInr: Number(exp.credit_limit ?? 0) - Number(exp.limit_used ?? 0),
    newParties: parties
      .filter(
        ([type, name]) =>
          !history.some(
            (h) =>
              normalize(
                h.extracted_fields?.[type === "buyer" ? "buyer_name" : type] ??
                  h[type === "buyer" ? "buyer_name" : type],
              ) === normalize(name),
          ),
      )
      .map(([, name]) => name),
    modelRisk: choice.risk_level,
    modelFlags: choice.risk_flags,
  });
  const service = admin();
  checked(
    await service.from("recommendations").insert({
      id: stableId(order.id, "recommendation"),
      order_id: order.id,
      ...choice,
      ...flags,
      options: choice.options.map((o) => ({
        ...o,
        fx_inr: fx,
        fx_date: fxDate,
      })),
    }),
  );
  const status = checked(
    await service.from("orders").select("status").eq("id", order.id).single(),
  )?.status;
  checked(
    await service.from("messages").insert({
      order_id: order.id,
      channel: "agent",
      direction: "inbound",
      sender_type: "agent",
      subject: "Financing recommendation",
      body: `${choice.rationale}\n${flags.risk_flags.join("\n")}`,
    }),
  );
  await event(service, order.id, "uploaded", status, {
    action: "recommendation",
    risk: flags.risk_level,
  });
  return order.id as string;
}
