"use client";
import { Info, Search } from "lucide-react";
import { useState, useTransition } from "react";
import { identityChecks, identityFields } from "@/lib/identity";
import { lookupCompanyByGstin, SUNDARAM_GSTIN } from "@/lib/lookup";
import {
  identityHelp,
  identityWarnings,
  type IdentityKey,
} from "@/lib/onboarding";
import { Heading, Nav, Next, Problem, Status, call } from "./ui";
import { UploadRow } from "./upload-row";
import type { Exporter, Run, StepProps, UploadedDoc } from "./types";

const keys = Object.keys(identityFields) as IdentityKey[];
export const reference = (exporter: Exporter | null) =>
  Object.fromEntries(keys.map((k) => [k, String(exporter?.[k] ?? "")]));

export function IdentityStep({
  exporter,
  saved,
  update,
  go,
  readOnly,
  preview,
  upload,
  remove,
  run,
}: StepProps & { run: Run }) {
  const values = saved.identity,
    checks = identityChecks(reference(exporter), values),
    warnings = identityWarnings(values),
    missing = keys.filter((k) => !values[k]?.trim()),
    mismatched = keys.filter((k) => checks[k] === "mismatch" && values[k]),
    [error, setError] = useState<string>(),
    [lookupMsg, setLookupMsg] = useState<{
      tone: "green" | "amber" | "red";
      text: string;
    }>(),
    [pending, start] = useTransition();
  const blocked = missing.length
    ? `Fill in ${missing.length === 1 ? identityFields[missing[0]] : `${missing.length} more fields`} to continue.`
    : mismatched.length
      ? "Correct the highlighted details to continue."
      : readOnly && !exporter
        ? "This shared demo is read-only, so a new business cannot be saved."
        : undefined;

  function fetchDetails() {
    const gstinInput = values.gstin?.trim() || SUNDARAM_GSTIN;
    const res = lookupCompanyByGstin(gstinInput);
    if (!res.ok) {
      setLookupMsg({ tone: "red", text: res.error });
      return;
    }
    update((s) => {
      const nextIdentity = { ...s.identity, ...res.fields };
      const nextProvenance = { ...s.provenance, ...res.sources };
      const hasTypedOwners = s.owners.some((o) => o.name.trim());
      return {
        identity: nextIdentity,
        provenance: nextProvenance,
        enterpriseSize: res.enterpriseSize ?? s.enterpriseSize,
        ...(res.people.length && !hasTypedOwners
          ? {
              owners: res.people.map((p) => ({ name: p.name, share: p.share })),
              ownerMeta: res.people.map((p) => ({
                role: p.role,
                pan: p.pan,
                kycVerified: p.kycVerified,
                source: p.source,
              })),
              signatoryIndex: Math.max(
                0,
                res.people.findIndex((p) => p.signatory),
              ),
            }
          : {}),
      };
    });
    setLookupMsg(
      res.matchedRegistry
        ? {
            tone: "green",
            text: `Filled from GSTN, DGFT and Udyam (${res.enterpriseSize ?? "MSME"}). MCA directors also loaded for step 4.`,
          }
        : {
            tone: "amber",
            text: "Derived PAN and IEC from your GSTIN. Fill the remaining fields or upload your certificates below.",
          },
    );
  }

  function onUploadChange(
    slot: string,
    doc: UploadedDoc | null,
    extracted?: Record<string, string>,
  ) {
    update((s) => {
      const nextUploads = { ...s.uploads };
      if (doc) nextUploads[slot] = doc;
      else delete nextUploads[slot];
      if (!extracted) return { uploads: nextUploads };
      const nextIdentity = { ...s.identity };
      const nextProvenance = { ...s.provenance };
      for (const [k, v] of Object.entries(extracted)) {
        if (v && !nextIdentity[k]?.trim()) {
          nextIdentity[k] = v;
          nextProvenance[k] = "UPLOAD";
        }
      }
      return {
        uploads: nextUploads,
        identity: nextIdentity,
        provenance: nextProvenance,
      };
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (blocked) return;
    // Read-only demo: the profile on record is unchanged, so nothing to save.
    if (readOnly) return go(2);
    setError(undefined);
    start(async () => {
      const result = await call(run, values);
      if (result.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={submit} noValidate>
      <Heading title="Tell us about your business">
        Enter your GSTIN to pre-fill from GSTN, DGFT and Udyam, or check the
        details already on your profile.
      </Heading>

      <div className="ob-lookup">
        <div className="ob-lookup-row">
          <div className="ob-lookup-input">
            <label htmlFor="ob-gstin-lookup">GSTIN lookup</label>
            <input
              id="ob-gstin-lookup"
              className="mono"
              value={values.gstin ?? ""}
              maxLength={15}
              placeholder={SUNDARAM_GSTIN}
              autoComplete="off"
              onChange={(e) =>
                update({
                  identity: { ...values, gstin: e.target.value.toUpperCase() },
                })
              }
            />
          </div>
          <button
            type="button"
            className="button ob-primary"
            onClick={fetchDetails}
          >
            <Search size={15} aria-hidden /> Fetch details
          </button>
        </div>
        {lookupMsg && (
          <p className={`ob-lookup-msg ob-tone-${lookupMsg.tone}`}>
            {lookupMsg.text}
          </p>
        )}
      </div>

      <div className="ob-fields">
        {keys.map((key) => {
          const help = identityHelp[key],
            check = checks[key],
            value = values[key] ?? "",
            bad = check === "mismatch" && !!value,
            tag = saved.provenance[key];
          return (
            <div
              key={key}
              className={`ob-field ${help.wide ? "ob-wide" : ""} ${bad ? "ob-bad" : ""}`}
            >
              <div className="ob-label">
                <span className="ob-label-main">
                  <label htmlFor={`ob-${key}`}>{identityFields[key]}</label>
                  {tag && value && <span className="ob-tag">{tag}</span>}
                  {key === "udyam_number" && saved.enterpriseSize && value && (
                    <span className="ob-tag">{saved.enterpriseSize}</span>
                  )}
                </span>
                {!value ? (
                  <Status tone="grey">Required</Status>
                ) : check === "matched" ? (
                  <Status tone="green">Matches your profile</Status>
                ) : bad ? (
                  <Status tone="red">Does not match</Status>
                ) : (
                  <Status tone="amber">Not yet checked</Status>
                )}
              </div>
              <input
                id={`ob-${key}`}
                name={key}
                value={value}
                maxLength={500}
                placeholder={help.example}
                autoComplete="off"
                aria-invalid={bad}
                aria-describedby={`ob-${key}-hint`}
                className={help.format ? "mono" : undefined}
                onChange={(e) =>
                  update({
                    identity: { ...values, [key]: e.target.value },
                    provenance: { ...saved.provenance, [key]: undefined },
                  })
                }
              />
              <p id={`ob-${key}-hint`} className="ob-hint">
                {bad ? (
                  <span className="ob-tone-red">
                    This is different from the {identityFields[key]} on your
                    registered profile. Check for typing mistakes. Your saved
                    details have not been changed.
                  </span>
                ) : warnings[key] && check !== "matched" ? (
                  <span className="ob-tone-amber">{warnings[key]}</span>
                ) : check === "no reference" && value ? (
                  "We have no earlier record to compare this with. It will be saved as entered."
                ) : (
                  help.hint
                )}
              </p>
            </div>
          );
        })}
      </div>

      <section className="ob-uploads" aria-label="Supporting certificates">
        <h2>Registration certificates</h2>
        <p className="ob-section-lead">
          Optional. If you upload a PDF, we extract any missing details
          automatically.
        </p>
        <div className="ob-upload-list">
          <UploadRow
            label="GST registration certificate"
            optional
            hint="Form GST REG-06 PDF."
            docKind="kyc"
            slot="gst_certificate"
            fileNamePrefix="gst_certificate"
            value={saved.uploads.gst_certificate}
            onChange={(doc, ext) => onUploadChange("gst_certificate", doc, ext)}
            uploadAction={upload}
            removeAction={remove}
            preview={preview}
            readOnly={readOnly}
          />
          <UploadRow
            label="IEC certificate"
            optional
            hint="Only needed if the DGFT lookup did not return your IEC."
            docKind="kyc"
            slot="iec_certificate"
            fileNamePrefix="iec_certificate"
            value={saved.uploads.iec_certificate}
            onChange={(doc, ext) => onUploadChange("iec_certificate", doc, ext)}
            uploadAction={upload}
            removeAction={remove}
            preview={preview}
            readOnly={readOnly}
          />
          <UploadRow
            label="Udyam certificate"
            optional
            hint="MSME registration certificate showing enterprise size."
            docKind="kyc"
            slot="udyam_certificate"
            fileNamePrefix="udyam_certificate"
            value={saved.uploads.udyam_certificate}
            onChange={(doc, ext) =>
              onUploadChange("udyam_certificate", doc, ext)
            }
            uploadAction={upload}
            removeAction={remove}
            preview={preview}
            readOnly={readOnly}
          />
        </div>
      </section>

      <p className="ob-note">
        <Info size={15} aria-hidden />
        <span>
          {exporter
            ? "We compare what you enter with the details already registered for your business. Registry lookup uses seeded demo data."
            : "Your details are saved to create your profile. Registry lookup uses seeded demo data."}
          {readOnly && " This shared demo is read-only, so nothing is saved."}
        </span>
      </p>
      {error && (
        <Problem
          title={
            error.startsWith("Mismatch")
              ? "Some details do not match your registered profile"
              : "We could not save your business details"
          }
          detail={error}
        >
          {error.startsWith("Mismatch")
            ? "Correct the entries and try again. Your registered details were not overwritten."
            : "Nothing was changed. Please try again."}
        </Problem>
      )}
      <Nav
        onBack={() => go(0)}
        finishLaterHref={preview ? null : "/profile"}
        hint={blocked}
        next={
          <Next type="submit" disabled={!!blocked} pending={pending}>
            Continue
          </Next>
        }
      />
    </form>
  );
}
