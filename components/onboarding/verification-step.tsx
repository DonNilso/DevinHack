"use client";
import { Check, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { identityChecks } from "@/lib/identity";
import { SUNDARAM_MCA_PEOPLE } from "@/lib/lookup";
import { formatOwners, ownershipTotal } from "@/lib/onboarding";
import { reference } from "./identity-step";
import { Heading, Nav, Next, Problem, ToneIcon, call, type Tone } from "./ui";
import { UploadRow } from "./upload-row";
import {
  sourceKinds,
  type Exporter,
  type NotifyChannel,
  type Run,
  type StepProps,
} from "./types";

export const kycValid = (e: Exporter | null, now = Date.now()) =>
  e?.kyc_status === "verified" &&
  (!e.kyc_expires_at || new Date(e.kyc_expires_at).getTime() > now);
export const day = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";
export const assessed = (e: Exporter | null) =>
  e?.credit_score != null && e.sanctions_status === "clear";

const notifyOptions: Array<{ key: NotifyChannel; label: string; via: string }> =
  [
    { key: "imessage", label: "iMessage", via: "Inkbox" },
    { key: "whatsapp", label: "WhatsApp", via: "Alerts" },
    { key: "email", label: "Email", via: "Resend" },
  ];

function explain(error: string) {
  if (/sanctions match/i.test(error))
    return {
      title: "A possible sanctions match needs a manual review",
      text: "The screening found a name similar to your business on a sanctions list. This is often a false alarm, but a person must review it before any financing estimate can be given. The result was recorded and nothing was sent to a bank.",
    };
  if (/read-only/i.test(error))
    return {
      title: "This shared demo is read-only",
      text: "New checks cannot be run here. The results already on record are shown below.",
    };
  if (/source summaries/i.test(error))
    return {
      title: "Some financial data is missing",
      text: "All three data sources are needed before your finances can be assessed. Go back and connect the missing source.",
    };
  if (/beneficial owners/i.test(error))
    return {
      title: "Add your beneficial owners",
      text: "Enter at least one owner, then run the checks again.",
    };
  return {
    title: "The checks could not be completed",
    text: "A verification service did not respond as expected. None of your checks were marked as passed. Please try again in a few minutes.",
  };
}

export function VerificationStep({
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
  const {
      owners,
      ownerMeta,
      signatoryIndex,
      sources,
      uploads,
      notifyChannels,
      termsAccepted,
    } = saved,
    router = useRouter(),
    [error, setError] = useState<string>(),
    [pending, start] = useTransition(),
    text = formatOwners(owners),
    total = ownershipTotal(owners),
    connected = sourceKinds.filter(
      (k) =>
        sources[k].status === "connected" ||
        (k === "account_aggregator" && Boolean(uploads.bank_statement)),
    ),
    checks = Object.values(identityChecks(reference(exporter), saved.identity)),
    sanctions = exporter?.sanctions_status,
    matched =
      sanctions === "potential_match" || /sanctions match/i.test(error ?? ""),
    scored = exporter?.credit_score != null,
    failed = !!error && !/sanctions match/i.test(error);

  const setOwner = (i: number, patch: Partial<(typeof owners)[number]>) =>
    update({
      owners: owners.map((o, j) => (i === j ? { ...o, ...patch } : o)),
    });

  const setMeta = (i: number, patch: Partial<(typeof ownerMeta)[number]>) =>
    update((s) => {
      const next = s.owners.map((_, j) => ({ ...(s.ownerMeta[j] ?? {}) }));
      next[i] = { ...next[i], ...patch };
      return { ownerMeta: next };
    });

  function toggleChannel(channel: NotifyChannel) {
    update((s) => ({
      notifyChannels: s.notifyChannels.includes(channel)
        ? s.notifyChannels.filter((c) => c !== channel)
        : [...s.notifyChannels, channel],
    }));
  }

  function loadMcaDemo() {
    update({
      owners: SUNDARAM_MCA_PEOPLE.map((p) => ({
        name: p.name,
        share: p.share,
      })),
      ownerMeta: SUNDARAM_MCA_PEOPLE.map((p) => ({
        role: p.role,
        pan: p.pan,
        kycVerified: p.kycVerified,
        source: p.source,
      })),
      signatoryIndex: 0,
    });
  }

  const items: { name: string; tone: Tone; text: string }[] = [
    checks.includes("mismatch")
      ? {
          name: "Business details",
          tone: "red",
          text: "Some details do not match your registered profile. Go back to Business identity to correct them.",
        }
      : checks.includes("no reference")
        ? {
            name: "Business details",
            tone: "amber",
            text: "Saved as you entered them. Not yet confirmed against another record.",
          }
        : {
            name: "Business details",
            tone: "green",
            text: "Match the details registered for your business.",
          },
    {
      name: "Financial data",
      tone: connected.length === sourceKinds.length ? "green" : "amber",
      text: `${connected.length} of ${sourceKinds.length} sources connected${preview ? " (synthetic data)" : " (demo data)"}.`,
    },
    {
      name: "Directors & beneficial owners",
      tone: text ? "green" : "amber",
      text: text
        ? `Declared with ${owners[signatoryIndex]?.name?.trim() || "primary owner"} as authorised signatory.`
        : "Add at least one director or beneficial owner (25%+).",
    },
    pending
      ? {
          name: "Sanctions, PEP & LEI screening",
          tone: "blue",
          text: "Checking OpenSanctions (UN, OFAC, EU, UK, MHA India), PEP, adverse media and GLEIF LEI…",
        }
      : matched
        ? {
            name: "Sanctions, PEP & LEI screening",
            tone: "red",
            text: "A possible match was found and needs a manual review.",
          }
        : failed
          ? {
              name: "Sanctions, PEP & LEI screening",
              tone: "amber",
              text: "Not confirmed. The last attempt did not finish.",
            }
          : sanctions === "clear"
            ? {
                name: "Sanctions, PEP & LEI screening",
                tone: "green",
                text: "Clear across OpenSanctions (UN, OFAC, EU, UK, MHA India), PEP, adverse media and GLEIF LEI.",
              }
            : {
                name: "Sanctions, PEP & LEI screening",
                tone: "amber",
                text: "Not run yet. Screens OpenSanctions (UN, OFAC, EU, UK, MHA India), PEP, adverse media and GLEIF LEI.",
              },
    pending
      ? {
          name: "Financial assessment",
          tone: "blue",
          text: "Reviewing your connected data to estimate financing capacity…",
        }
      : matched
        ? {
            name: "Financial assessment",
            tone: "amber",
            text: "Not issued. It can only run after the sanctions review is resolved.",
          }
        : failed
          ? {
              name: "Financial assessment",
              tone: "amber",
              text: "Not confirmed. The last attempt did not finish.",
            }
          : scored
            ? {
                name: "Financial assessment",
                tone: "green",
                text: "An indicative assessment is on record. Running the checks again will refresh it.",
              }
            : {
                name: "Financial assessment",
                tone: "amber",
                text: "Not run yet. It starts once the sanctions screening is clear.",
              },
    kycValid(exporter)
      ? {
          name: "Know Your Customer (KYC)",
          tone: "green",
          text: exporter?.kyc_expires_at
            ? `Verified until ${day(exporter.kyc_expires_at)}.`
            : "Verified.",
        }
      : {
          name: "Know Your Customer (KYC)",
          tone: "amber",
          text: "Not yet verified. It is confirmed only when a connected source independently shows the same business details.",
        },
  ];
  const blocked = readOnly
    ? "This shared demo is read-only, so new checks cannot be run."
    : !saved.consent || connected.length < sourceKinds.length
      ? "Go back and connect all three data sources, with your consent, before running the checks."
      : !text
        ? "Add at least one beneficial owner to continue."
        : total > 100
          ? "Ownership shares add up to more than 100%."
          : !termsAccepted
            ? "Confirm the declaration checkbox below to run the checks."
            : undefined;
  const friendly = error && explain(error);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (blocked) return;
        setError(undefined);
        start(async () => {
          const sigOwner = owners[signatoryIndex]?.name?.trim() || "";
          const sigRole = ownerMeta[signatoryIndex]?.role?.trim() || "";
          const signatoryLabel = sigOwner
            ? sigRole
              ? `${sigOwner}, ${sigRole}`
              : sigOwner
            : "";
          const result = await call(run, {
            owners: text,
            ...(signatoryLabel ? { authorised_signatory: signatoryLabel } : {}),
            notify_channels: notifyChannels.join(","),
          });
          if (result.error) {
            setError(result.error);
            // A recorded screening result changes the profile on record.
            router.refresh();
          }
        });
      }}
    >
      <Heading title="People, authority & checks">
        Confirm directors, beneficial owners (25%+) and your authorised
        signatory, then run screening and scoring.
      </Heading>
      <div className="ob-split">
        <section className="ob-panel">
          <div className="between">
            <h2>Directors &amp; owners</h2>
            {!owners.some((o) => o.name.trim()) && (
              <button
                type="button"
                className="ob-link-btn"
                onClick={loadMcaDemo}
              >
                Load from MCA
              </button>
            )}
          </div>
          <p>
            Banks need every beneficial owner holding 25% or more. Choose one
            person as the authorised signatory.
          </p>
          <div className="ob-owners">
            {owners.map((o, i) => {
              const meta = ownerMeta[i] ?? {};
              return (
                <div className="ob-person" key={i}>
                  <div className="ob-owner">
                    <label>
                      {i === 0 ? (
                        "Full name"
                      ) : (
                        <span className="ob-sr">Full name</span>
                      )}
                      <input
                        value={o.name}
                        maxLength={120}
                        placeholder="As on their PAN card"
                        disabled={pending}
                        onChange={(e) => setOwner(i, { name: e.target.value })}
                      />
                    </label>
                    <label>
                      {i === 0 ? (
                        "Share %"
                      ) : (
                        <span className="ob-sr">Share %</span>
                      )}
                      <input
                        className="mono"
                        inputMode="decimal"
                        value={o.share}
                        maxLength={5}
                        placeholder="25+"
                        disabled={pending}
                        onChange={(e) =>
                          setOwner(i, {
                            share: e.target.value.replace(/[^\d.]/g, ""),
                          })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className="ob-ghost"
                      aria-label={`Remove person ${i + 1}`}
                      disabled={owners.length === 1 || pending}
                      onClick={() =>
                        update((s) => {
                          const nextOwners = s.owners.filter((_, j) => j !== i);
                          const nextMeta = s.ownerMeta.filter(
                            (_, j) => j !== i,
                          );
                          const nextSig =
                            s.signatoryIndex === i
                              ? 0
                              : s.signatoryIndex > i
                                ? s.signatoryIndex - 1
                                : s.signatoryIndex;
                          return {
                            owners: nextOwners,
                            ownerMeta: nextMeta,
                            signatoryIndex: Math.min(
                              nextSig,
                              Math.max(0, nextOwners.length - 1),
                            ),
                          };
                        })
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="ob-person-meta">
                    <label className="ob-radio">
                      <input
                        type="radio"
                        name="authorised_signatory"
                        checked={signatoryIndex === i}
                        disabled={pending}
                        onChange={() => update({ signatoryIndex: i })}
                      />
                      <span>Authorised signatory</span>
                    </label>
                    <div className="ob-person-tags">
                      {meta.role && <span className="ob-tag">{meta.role}</span>}
                      {meta.pan && (
                        <span className="ob-tag mono">{meta.pan}</span>
                      )}
                      {meta.source && (
                        <span className="ob-tag">{meta.source}</span>
                      )}
                      {meta.kycVerified && (
                        <span className="ob-kyc-ok">
                          <Check size={12} aria-hidden /> KYC verified
                        </span>
                      )}
                      {!meta.role && (
                        <input
                          className="ob-role-input"
                          placeholder="Role (optional)"
                          value={meta.role ?? ""}
                          maxLength={40}
                          disabled={pending}
                          onChange={(e) => setMeta(i, { role: e.target.value })}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="between">
            <button
              type="button"
              className="button secondary"
              disabled={owners.length >= 8 || pending}
              onClick={() =>
                update((s) => ({
                  owners: [...s.owners, { name: "", share: "" }],
                  ownerMeta: [...s.ownerMeta, {}],
                }))
              }
            >
              <Plus size={15} /> Add person
            </button>
            {total > 0 && (
              <small className={total > 100 ? "ob-tone-red" : "soft"}>
                Total declared: {total}%
              </small>
            )}
          </div>
        </section>
        <section className="ob-panel">
          <h2>Verification checklist</h2>
          <p>
            {pending
              ? "Running your checks. This usually takes under a minute."
              : "Green items are complete. Amber items are still to do."}
          </p>
          <ul className="ob-checklist" aria-live="polite">
            {items.map((item) => (
              <li key={item.name}>
                <ToneIcon tone={item.tone} size={20} />
                <div>
                  <strong>{item.name}</strong>
                  <p>{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="ob-panel ob-sign-panel">
        <div className="ob-sign-block">
          <h2>Authority letter &amp; notifications</h2>
          <div className="ob-upload-list">
            <UploadRow
              label="Board resolution or authority letter"
              optional
              hint="Authorising the signatory above to request export financing."
              docKind="kyc"
              slot="board_resolution"
              fileNamePrefix="board_resolution"
              value={uploads.board_resolution}
              onChange={(doc) =>
                update((s) => {
                  const next = { ...s.uploads };
                  if (doc) next.board_resolution = doc;
                  else delete next.board_resolution;
                  return { uploads: next };
                })
              }
              uploadAction={upload}
              removeAction={remove}
              disabled={pending}
              preview={preview}
              readOnly={readOnly}
            />
          </div>
        </div>

        <div className="ob-sign-block">
          <h3>Where should we send bank updates?</h3>
          <div
            className="ob-chips"
            role="group"
            aria-label="Notification channels"
          >
            {notifyOptions.map((opt) => {
              const active = notifyChannels.includes(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  className={`ob-chip ${active ? "ob-chip-on" : ""}`}
                  aria-pressed={active}
                  disabled={pending}
                  onClick={() => toggleChannel(opt.key)}
                >
                  {active && <Check size={13} aria-hidden />}
                  <span>{opt.label}</span>
                  <small>{opt.via}</small>
                </button>
              );
            })}
          </div>
        </div>

        <label className="ob-check">
          <input
            type="checkbox"
            checked={termsAccepted}
            disabled={pending}
            onChange={(e) => update({ termsAccepted: e.target.checked })}
          />
          <span>
            I confirm the directors, beneficial owners and details above are
            accurate and accept Trade Passport’s onboarding terms.
          </span>
        </label>
      </section>

      {friendly && (
        <Problem
          title={friendly.title}
          detail={error}
          tone={/sanctions match/i.test(error!) ? "red" : "amber"}
        >
          {friendly.text}
        </Problem>
      )}
      <Nav
        onBack={pending ? undefined : () => go(2)}
        finishLaterHref={preview ? null : "/profile"}
        hint={blocked}
        next={
          <>
            {(readOnly || scored) && !pending && (
              <button
                type="button"
                className="button secondary"
                onClick={() => go(4)}
              >
                View passport
              </button>
            )}
            <Next type="submit" disabled={!!blocked} pending={pending}>
              {scored || failed || matched ? "Run checks again" : "Run checks"}
            </Next>
          </>
        }
      />
    </form>
  );
}
