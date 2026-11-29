"use client";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { identityChecks } from "@/lib/identity";
import { formatOwners, ownershipTotal } from "@/lib/onboarding";
import { reference } from "./identity-step";
import { Heading, Nav, Next, Problem, ToneIcon, call, type Tone } from "./ui";
import { sourceKinds, type Exporter, type Run, type StepProps } from "./types";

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
  run,
}: StepProps & { run: Run }) {
  const { owners, sources } = saved,
    router = useRouter(),
    [error, setError] = useState<string>(),
    [pending, start] = useTransition(),
    text = formatOwners(owners),
    total = ownershipTotal(owners),
    connected = sourceKinds.filter((k) => sources[k].status === "connected"),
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
      name: "Beneficial owners",
      tone: text ? "green" : "amber",
      text: text
        ? "Declared by you. Owner documents are not checked at this step."
        : "Add at least one owner above.",
    },
    pending
      ? {
          name: "Sanctions screening",
          tone: "blue",
          text: "Checking your business name against international sanctions lists…",
        }
      : matched
        ? {
            name: "Sanctions screening",
            tone: "red",
            text: "A possible match was found and needs a manual review.",
          }
        : failed
          ? {
              name: "Sanctions screening",
              tone: "amber",
              text: "Not confirmed. The last attempt did not finish.",
            }
          : sanctions === "clear"
            ? {
                name: "Sanctions screening",
                tone: "green",
                text: "No match found on the most recent check.",
              }
            : {
                name: "Sanctions screening",
                tone: "amber",
                text: "Not run yet. We check your business name against international sanctions lists.",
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
          const result = await call(run, { owners: text });
          if (result.error) {
            setError(result.error);
            // A recorded screening result changes the profile on record.
            router.refresh();
          }
        });
      }}
    >
      <Heading title="Owners and verification">
        Banks must know who owns a business before they lend to it. Tell us who
        your owners are, then we run the standard checks for you.
      </Heading>
      <div className="ob-split">
        <section className="ob-panel">
          <h2>Beneficial owners</h2>
          <p>
            A beneficial owner is a person who owns or controls a significant
            part of the business, usually 10% or more.
          </p>
          <div className="ob-owners">
            {owners.map((o, i) => (
              <div className="ob-owner" key={i}>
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
                  {i === 0 ? "Share %" : <span className="ob-sr">Share %</span>}
                  <input
                    className="mono"
                    inputMode="decimal"
                    value={o.share}
                    maxLength={5}
                    placeholder="Optional"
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
                  aria-label={`Remove owner ${i + 1}`}
                  disabled={owners.length === 1 || pending}
                  onClick={() =>
                    update({ owners: owners.filter((_, j) => j !== i) })
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <div className="between">
            <button
              type="button"
              className="button secondary"
              disabled={owners.length >= 8 || pending}
              onClick={() =>
                update({ owners: [...owners, { name: "", share: "" }] })
              }
            >
              <Plus size={15} /> Add another owner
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
