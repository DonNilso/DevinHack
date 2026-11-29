import Link from "next/link";
import { redirect } from "next/navigation";
import { Action } from "@/components/action";
import { myExporter, db, checked } from "@/lib/db";
import { cash, label } from "@/lib/utils";
import { runChecks } from "../onboard/actions";
export default async function Profile() {
  const e = await myExporter();
  if (!e) redirect("/onboard");
  const screenings = checked(
    await (
      await db()
    )
      .from("screenings")
      .select("*")
      .eq("exporter_id", e.id)
      .order("created_at", { ascending: false }),
  );
  return (
    <>
      <p className="eyebrow">EXPORTER PASSPORT</p>
      <h1>Business profile</h1>
      <p>{e.legal_name}</p>
      <div className="grid space">
        {[
          ["Cash-flow score", e.credit_score ?? "—"],
          ["Credit limit", cash(e.credit_limit)],
          ["Limit used", cash(e.limit_used)],
        ].map(([k, v]) => (
          <div className="card" key={k}>
            <p>{k}</p>
            <div className="metric">{v}</div>
          </div>
        ))}
      </div>
      <section className="card stack">
        <h2>Verification</h2>
        <p>
          KYC: {e.kyc_status} · Expires {e.kyc_expires_at ?? "not recorded"}
        </p>
        <p>Sanctions: {e.sanctions_status}</p>
        <p>{(e.score_explanation?.reasons ?? []).join(" · ")}</p>
        <Link className="text-link" href="/onboard">
          Open onboarding
        </Link>
        <Action run={runChecks} title="Re-run checks">
          {!e.score_explanation?.owners && (
            <label>
              Beneficial owners
              <input name="owners" required />
            </label>
          )}
        </Action>
      </section>
      <section className="card">
        <h2>Screening history</h2>
        {screenings?.map((s) => (
          <div className="list-row" key={s.id}>
            {label(s.subject_type)} · {s.subject_name} · {label(s.result)}
          </div>
        ))}
      </section>
    </>
  );
}
