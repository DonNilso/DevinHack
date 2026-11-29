"use client";
import { Info } from "lucide-react";
import { useState, useTransition } from "react";
import { identityChecks, identityFields } from "@/lib/identity";
import {
  identityHelp,
  identityWarnings,
  type IdentityKey,
} from "@/lib/onboarding";
import { Heading, Nav, Next, Problem, Status, call } from "./ui";
import type { Exporter, Run, StepProps } from "./types";

const keys = Object.keys(identityFields) as IdentityKey[];
export const reference = (exporter: Exporter | null) =>
  Object.fromEntries(keys.map((k) => [k, String(exporter?.[k] ?? "")]));

export function IdentityStep({
  exporter,
  saved,
  update,
  go,
  readOnly,
  run,
}: StepProps & { run: Run }) {
  const values = saved.identity,
    checks = identityChecks(reference(exporter), values),
    warnings = identityWarnings(values),
    missing = keys.filter((k) => !values[k]?.trim()),
    mismatched = keys.filter((k) => checks[k] === "mismatch" && values[k]),
    [error, setError] = useState<string>(),
    [pending, start] = useTransition();
  const blocked = missing.length
    ? `Fill in ${missing.length === 1 ? identityFields[missing[0]] : `${missing.length} more fields`} to continue.`
    : mismatched.length
      ? "Correct the highlighted details to continue."
      : readOnly && !exporter
        ? "This shared demo is read-only, so a new business cannot be saved."
        : undefined;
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
        These are the standard identifiers every Indian exporter already has.
        {exporter
          ? " We have filled in what is on your profile. Please check each one."
          : " You will find them on your registration certificates."}
      </Heading>
      <div className="ob-fields">
        {keys.map((key) => {
          const help = identityHelp[key],
            check = checks[key],
            value = values[key] ?? "",
            bad = check === "mismatch" && !!value;
          return (
            <div
              key={key}
              className={`ob-field ${help.wide ? "ob-wide" : ""} ${bad ? "ob-bad" : ""}`}
            >
              <div className="ob-label">
                <label htmlFor={`ob-${key}`}>{identityFields[key]}</label>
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
                  update({ identity: { ...values, [key]: e.target.value } })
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
      <p className="ob-note">
        <Info size={15} aria-hidden />
        <span>
          {exporter
            ? "We compare what you enter with the details already registered for your business. This confirms consistency. It is not a government database lookup."
            : "Your details are saved to create your profile. They are not checked against a government database at this step."}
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
