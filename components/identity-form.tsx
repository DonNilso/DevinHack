"use client";
import { useState } from "react";
import { Action } from "./action";
import { identity } from "@/app/(workspace)/onboard/actions";
import { identityFields, identityChecks } from "@/lib/identity";
export function IdentityForm({
  reference,
}: {
  reference: Record<string, string>;
}) {
  const [values, set] = useState(reference);
  const checks = identityChecks(reference, values);
  return (
    <Action run={identity} title="Continue to data sources">
      <div className="fields">
        {Object.entries(identityFields).map(([key, name]) => (
          <label key={key}>
            {name}
            <input
              required
              name={key}
              value={values[key] ?? ""}
              onChange={(e) => set({ ...values, [key]: e.target.value })}
            />
            <small
              className={`pill ${checks[key] === "matched" ? "green" : "amber"}`}
            >
              {checks[key] === "matched" ? "✓ Matches profile" : checks[key]}
            </small>
          </label>
        ))}
      </div>
    </Action>
  );
}
