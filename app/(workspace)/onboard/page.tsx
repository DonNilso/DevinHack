import Link from "next/link";
import { Action } from "@/components/action";
import { IdentityForm } from "@/components/identity-form";
import { requireRole } from "@/lib/db";
import { getExporterProfile } from "@/lib/cache";
import { identityFields } from "@/lib/identity";
import { sourceNames } from "@/lib/sources";
import { connect, runChecks } from "./actions";
export default async function Onboard({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  await requireRole("exporter");
  const [exp, { step: stepParam }] = await Promise.all([
      getExporterProfile(),
      searchParams,
    ]),
    step = exp ? Math.min(3, Math.max(1, Number(stepParam) || 1)) : 1;
  return (
    <>
      <p className="eyebrow">EXPORTER PASSPORT &nbsp; / &nbsp; 0{step} OF 03</p>
      <h1>
        {
          ["Business identity", "Connect data sources", "Owners and checks"][
            step - 1
          ]
        }
      </h1>
      <nav className="row space">
        {["Identity", "Sources", "Owners"].map((x, i) => (
          <Link
            key={x}
            className={`pill ${step === i + 1 ? "blue" : ""}`}
            href={`/onboard?step=${i + 1}`}
          >
            0{i + 1} · {x}
          </Link>
        ))}
      </nav>
      {step === 1 ? (
        <section className="card">
          <IdentityForm
            reference={Object.fromEntries(
              Object.keys(identityFields).map((k) => [
                k,
                String(exp?.[k] ?? ""),
              ]),
            )}
          />
        </section>
      ) : step === 2 ? (
        <>
          <p>
            Demo connections read your existing Supabase summaries, not live
            banking or tax feeds.
          </p>
          <div className="grid space">
            {Object.entries(sourceNames).map(([k, v]) => (
              <section className="card stack" key={k}>
                <h2>{v}</h2>
                <Action run={connect} secondary title="Connect">
                  <input type="hidden" name="kind" value={k} />
                </Action>
              </section>
            ))}
          </div>
          <Link className="button" href="/onboard?step=3">
            Continue to owners
          </Link>
        </>
      ) : (
        <section className="card stack">
          <p>
            Run a sanctions check on the exporter and calculate an indicative
            limit from the connected data.
          </p>
          <Action run={runChecks} title="Screen and score">
            <label>
              Beneficial owners
              <textarea
                name="owners"
                required
                defaultValue={exp?.score_explanation?.owners}
              />
            </label>
          </Action>
        </section>
      )}
    </>
  );
}
