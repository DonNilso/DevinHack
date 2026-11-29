import {
  ArrowUpRight,
  FileCheck2,
  Landmark,
  Route,
  ShieldCheck,
} from "lucide-react";
import { Action } from "@/components/action";
import { Brand } from "@/components/brand";
import { demoConfigured } from "@/lib/config";
import { enterDemo } from "./actions";
export const dynamic = "force-dynamic";
export default function Login() {
  const ready = demoConfigured();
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
          <p className="eyebrow">SHARED EXPORTER DEMO</p>
          <h2>Sundaram Knitwear</h2>
          <p>
            Explore the exporter’s orders, bank replies and financing
            applications. Everyone enters the same workspace. No signup
            required.
          </p>
          <Action run={enterDemo} title="Enter demo" disabled={!ready} />
          {!ready && (
            <p className="alert">
              Demo not connected yet. The workspace owner needs to configure the
              Supabase connection and demo account password.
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
