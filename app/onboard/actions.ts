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
import type { RemoveResult, UploadResult } from "@/components/onboarding/types";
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
    const rawSignatory =
      data.get("authorised_signatory") ??
      exp.score_explanation?.authorised_signatory;
    const authorised_signatory =
      typeof rawSignatory === "string" && rawSignatory.trim()
        ? rawSignatory.trim().slice(0, 200)
        : undefined;
    const rawChannels = data.get("notify_channels");
    const allowedChannels = new Set(["imessage", "whatsapp", "email"]);
    const notify_channels =
      typeof rawChannels === "string"
        ? rawChannels
            .split(",")
            .map((c) => c.trim())
            .filter((c) => allowedChannels.has(c))
        : Array.isArray(exp.score_explanation?.notify_channels)
          ? exp.score_explanation.notify_channels
          : undefined;
    const service = admin();
    const rawSummaries = await Promise.all(
      Object.entries(connectors).map(async ([kind, c]) => {
        const found = await c.read(exp.id);
        if (found?.summary && Object.keys(found.summary).length) return found;
        if (kind === "account_aggregator") {
          const bankDoc = checked(
            await service
              .from("documents")
              .select("id,storage_path")
              .eq("exporter_id", exp.id)
              .eq("kind", "bank_statement")
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle(),
          );
          if (bankDoc) {
            return {
              kind,
              provider: "bank_statement_pdf",
              summary: {
                source: "uploaded_bank_statement",
                document_id: bankDoc.id,
                storage_path: bankDoc.storage_path,
              },
            };
          }
        }
        return found;
      }),
    );
    if (rawSummaries.some((s) => !s?.summary || !Object.keys(s.summary).length))
      throw new Error(
        "All three source summaries are required before scoring.",
      );
    const summaries = rawSummaries;
    const result = await screen(exp.legal_name);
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
          score_explanation: {
            ...score,
            owners,
            ...(authorised_signatory ? { authorised_signatory } : {}),
            ...(notify_channels ? { notify_channels } : {}),
          },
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

const EXTRACTABLE_KYC_SLOTS = new Set([
  "gst_certificate",
  "iec_certificate",
  "udyam_certificate",
]);

const kycExtractSchema = z.object({
  legal_name: z.string().optional(),
  address: z.string().optional(),
  pan: z.string().optional(),
  gstin: z.string().optional(),
  iec_code: z.string().optional(),
  udyam_number: z.string().optional(),
});

export async function uploadDocument(form: FormData): Promise<UploadResult> {
  try {
    requireDemoWrites();
    const exp = await myExporter();
    if (!exp) {
      return {
        ok: false,
        error: "Save your business details first before uploading files.",
      };
    }
    const kind = z
      .enum(["kyc", "bank_statement", "ecgc_cover"])
      .parse(form.get("kind"));
    const rawPrefix = String(form.get("prefix") ?? form.get("slot") ?? kind)
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 40);
    const prefix = rawPrefix || kind;
    const pdf = form.get("file");
    if (!(pdf instanceof File) || !pdf.size || pdf.size > 3 * 1024 * 1024) {
      return { ok: false, error: "Select a PDF up to 3 MB." };
    }
    const bytes = Buffer.from(await pdf.arrayBuffer());
    if (bytes.subarray(0, 5).toString() !== "%PDF-") {
      return { ok: false, error: "The file is not a valid PDF." };
    }
    const bucket = "exporter-files";
    const storagePath = `${exp.id}/onboarding/${prefix}_${crypto.randomUUID()}.pdf`;
    const service = admin();
    checked(
      await service.storage
        .from(bucket)
        .upload(storagePath, bytes, { contentType: "application/pdf" }),
    );
    const docRow = checked(
      await service
        .from("documents")
        .insert({
          exporter_id: exp.id,
          kind,
          bucket,
          storage_path: storagePath,
        })
        .select("id")
        .single(),
    );
    const slot = String(form.get("slot") ?? "").toLowerCase();
    let extracted: Record<string, string> | undefined;
    if (
      kind === "kyc" &&
      EXTRACTABLE_KYC_SLOTS.has(slot) &&
      process.env.ANTHROPIC_API_KEY?.trim()
    ) {
      try {
        const parsed = await evaluate(
          kycExtractSchema,
          "Extract any Indian business registration identifiers (legal_name, address, pan, gstin, iec_code, udyam_number) explicitly present in this KYC certificate. Omit any field not clearly shown.",
          { slot: prefix },
          bytes,
        );
        const clean = Object.fromEntries(
          Object.entries(parsed).filter(
            ([, v]) => typeof v === "string" && v.trim().length > 0,
          ),
        ) as Record<string, string>;
        if (Object.keys(clean).length) extracted = clean;
      } catch {
        // Upload succeeded; extraction is best-effort pre-fill.
      }
    }
    invalidateWorkspaceCache();
    return {
      ok: true,
      doc: {
        name: pdf.name,
        storagePath,
        documentId: docRow?.id,
      },
      extracted,
    };
  } catch (e) {
    const err = failure(e);
    return { ok: false, error: err.error ?? "Upload failed." };
  }
}

export async function removeDocument(
  documentId: string,
): Promise<RemoveResult> {
  try {
    requireDemoWrites();
    const exp = await myExporter();
    if (!exp) return { ok: false, error: "Business profile not found." };
    const id = z.string().uuid().parse(documentId);
    const service = admin();
    const doc = checked(
      await service
        .from("documents")
        .select("id,bucket,storage_path")
        .eq("id", id)
        .eq("exporter_id", exp.id)
        .eq("bucket", "exporter-files")
        .maybeSingle(),
    );
    if (!doc) return { ok: true };
    if (doc.storage_path) {
      const removed = await service.storage
        .from(doc.bucket)
        .remove([doc.storage_path]);
      if (removed.error) {
        return { ok: false, error: "Could not remove stored file." };
      }
    }
    checked(
      await service
        .from("documents")
        .delete()
        .eq("id", doc.id)
        .eq("exporter_id", exp.id),
    );
    invalidateWorkspaceCache();
    return { ok: true };
  } catch (e) {
    const err = failure(e);
    return { ok: false, error: err.error ?? "Could not remove document." };
  }
}
