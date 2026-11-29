"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { myExporter, requireRole, checked, admin } from "@/lib/db";
import { identityChecks, identityFields, renewedKyc } from "@/lib/identity";
import { connectors, type SourceKind } from "@/lib/sources";
import { failure } from "@/lib/forms";
import { evaluate } from "@/lib/ai";
import { screen } from "@/lib/providers";
import type { Result } from "@/components/action";
import { requireDemoWrites } from "@/lib/demo-policy";
import { invalidateWorkspaceCache } from "@/lib/cache";
export async function identity(_: Result, data: FormData): Promise<Result> {
  try {
    requireDemoWrites();
    const { client, user } = await requireRole("exporter");
    const current = await myExporter();
    const entered = Object.fromEntries(
      Object.keys(identityFields).map((k) => [
        k,
        z.string().trim().min(1).max(500).parse(data.get(k)),
      ]),
    );
    if (!current) {
      checked(
        await client
          .from("exporters")
          .insert({ ...entered, owner_id: user.id }),
      );
      invalidateWorkspaceCache();
    } else {
      const checks = identityChecks(current, entered);
      if (Object.values(checks).includes("mismatch"))
        return {
          error:
            "Mismatch: " +
            Object.entries(checks)
              .filter(([, v]) => v === "mismatch")
              .map(([k]) => k)
              .join(", ") +
            ". Correct the entry or contact your analyst; reference data was not overwritten.",
        };
    }
  } catch (e) {
    return failure(e);
  }
  redirect("/onboard?step=2");
}
export async function connect(_: Result, data: FormData): Promise<Result> {
  try {
    const exp = await myExporter();
    if (!exp) throw new Error("Complete business identity first.");
    const kind = z
      .enum(["account_aggregator", "gst", "accounting"])
      .parse(data.get("kind")) as SourceKind;
    const row = await connectors[kind].read(exp.id);
    if (!row || !row.summary || !Object.keys(row.summary).length)
      throw new Error(
        "No seeded source summary is available. No connection was reported.",
      );
    return {
      notice: `Seeded ${row.provider} summary loaded: ${JSON.stringify(row.summary)}`,
    };
  } catch (e) {
    return failure(e);
  }
}
export async function runChecks(_: Result, data: FormData) {
  return checks(data, "/profile");
}
// Same checks, finishing on the onboarding passport step.
export async function verify(_: Result, data: FormData) {
  return checks(data, "/onboard?step=4");
}
async function checks(data: FormData, done: string): Promise<Result> {
  try {
    requireDemoWrites();
    const exp = await myExporter();
    if (!exp) throw new Error("Complete your business identity first.");
    const owners = z
      .string()
      .trim()
      .min(1, "Enter beneficial owners.")
      .max(1000)
      .parse(data.get("owners") ?? exp.score_explanation?.owners);
    const summaries = await Promise.all(
      Object.values(connectors).map((c) => c.read(exp.id)),
    );
    if (summaries.some((s) => !s?.summary || !Object.keys(s.summary).length))
      throw new Error(
        "All three source summaries are required before scoring.",
      );
    const result = await screen(exp.legal_name);
    const service = admin();
    checked(
      await service.from("screenings").insert({
        exporter_id: exp.id,
        subject_type: "exporter",
        subject_name: exp.legal_name,
        provider: "opensanctions",
        ...result,
      }),
    );
    checked(
      await service
        .from("exporters")
        .update({ sanctions_status: result.result })
        .eq("id", exp.id)
        .select("id")
        .single(),
    );
    if (result.result !== "clear") {
      invalidateWorkspaceCache();
      return {
        error:
          "Potential sanctions match. Screening recorded; no new limit was issued.",
      };
    }
    const score = await evaluate(
      z.object({
        score: z.int().min(0).max(1000),
        credit_limit_inr: z.number().nonnegative(),
        risk_rating: z.enum(["low", "medium", "high"]),
        reasons: z.array(z.string()).min(1).max(5),
        missing_data: z.array(z.string()),
      }),
      "Estimate an indicative cash-flow score and limit in INR from these three summaries. This is not a bank sanction.",
      summaries,
    );
    checked(
      await service
        .from("exporters")
        .update({
          ...renewedKyc(
            exp,
            summaries.map((s) => s?.summary),
          ),
          credit_score: score.score,
          credit_limit: score.credit_limit_inr,
          score_explanation: { ...score, owners },
        })
        .eq("id", exp.id)
        .select("id")
        .single(),
    );
    invalidateWorkspaceCache();
  } catch (e) {
    return failure(e);
  }
  redirect(done);
}
