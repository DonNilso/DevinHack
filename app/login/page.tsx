import {
  ArrowUpRight,
  FileCheck2,
  Landmark,
  Route,
  ShieldCheck,
} from "lucide-react";
import { Action } from "@/components/action";
import { Brand } from "@/components/brand";
import { hasAuth } from "@/lib/config";
import { login } from "./actions";
export const dynamic = "force-dynamic";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const ready = hasAuth();
  return (
    <main className="landing">
      <header>
        <Brand />
        <span className="eyebrow">EXPORT FINANCE &nbsp;/&nbsp; WORKSPACE</span>
      </header>
      <div className="landing-grid">
        <section className="intro">
          <p className="eyebrow">
            <span className="dot" /> TRADE OPERATIONS &nbsp; / &nbsp; INDIA
          </p>
          <h1>
            One workspace.
            <br />
            Every export order.
          </h1>
          <p className="lede">
            From packing credit to repayment, know where each application stands
            and what happens next.
          </p>
          <div className="route-card">
            <div className="between">
              <span className="eyebrow">APPLICATION LIFECYCLE</span>
              <Route size={18} />
            </div>
            <div className="stations">
              {[
                [FileCheck2, "01", "Prepare"],
                [Landmark, "02", "Apply"],
                [ShieldCheck, "03", "Track"],
              ].map(([Icon, num, text]) => {
                const I = Icon as typeof Landmark;
                return (
                  <div key={String(num)}>
                    <I size={23} />
                    <small>{String(num)}</small>
                    <strong>{String(text)}</strong>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        <section className="login-card">
          <ArrowUpRight size={26} />
          <p className="eyebrow">ACCOUNT ACCESS</p>
          <h2>Open your workspace</h2>
          <p>Enter your email to receive a secure sign-in link.</p>
          {(await searchParams).error && (
            <p className="alert">
              The link is invalid or expired. Request another below.
            </p>
          )}
          <Action run={login} title="Send sign-in link" disabled={!ready}>
            <label>
              Work email
              <input
                name="email"
                type="email"
                placeholder="you@company.com"
                required
              />
            </label>
          </Action>
          <details>
            <summary>Use a demo account password</summary>
            <Action run={login} title="Sign in" secondary disabled={!ready}>
              <label>
                Email
                <input name="email" type="email" required />
              </label>
              <label>
                Password
                <input name="password" type="password" required />
              </label>
            </Action>
          </details>
          {!ready && (
            <p className="alert">
              Workspace setup required: configure the Supabase URL and anon key
              to enable sign-in.
            </p>
          )}
        </section>
      </div>
      <footer>
        <span>TRADEPASSPORT</span>
        <span>Banks provide financing. We track the application.</span>
      </footer>
    </main>
  );
}
