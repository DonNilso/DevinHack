import { FilePlus2, LayoutDashboard, UserCheck } from "lucide-react";
import { Action } from "@/components/action";
import { Brand } from "@/components/brand";
import { ClearOnboardingDraft } from "@/components/onboarding/flow";
import { demoConfigured } from "@/lib/config";
import { demoWritesEnabled } from "@/lib/demo-policy";
import { enterDemo } from "./actions";
export const dynamic = "force-dynamic";
export default function Login() {
  const ready = demoConfigured();
  const writable = demoWritesEnabled();
  const cards = [
    {
      num: "01",
      title: "Onboarding",
      badge: "In design · Team member",
      badgeTone: "amber",
      description:
        "Business identity verification, data source connections, sanctions screening, and cash-flow scoring. Currently being designed by a team member.",
      cta: "Open onboarding",
      next: "/onboard",
      secondary: true,
      Icon: UserCheck,
    },
    {
      num: "02",
      title: "Dashboard",
      badge: "Live",
      badgeTone: "green",
      description:
        "Track Sundaram Knitwear’s export orders across status lanes, review days in status, and inspect the 90-day cash calendar.",
      cta: "Go to dashboard",
      next: "/",
      secondary: false,
      Icon: LayoutDashboard,
    },
    {
      num: "03",
      title: "Application",
      badge: "Live",
      badgeTone: "green",
      description:
        "Upload an LC or export contract PDF, run Claude MT700 extraction and counterparty checks, compare financing options, and prepare bank forms.",
      cta: "Go to application",
      next: "/orders/new",
      secondary: false,
      Icon: FilePlus2,
    },
  ];
  return (
    <main className="landing">
      <ClearOnboardingDraft />
      <header>
        <Brand />
        <div className="between">
          <span className="eyebrow">
            DEMO CONTROL &nbsp;/&nbsp; SUNDARAM KNITWEAR
          </span>
          <span
            className={`pill ${ready ? (writable ? "green" : "blue") : "amber"}`}
          >
            {!ready
              ? "Setup required"
              : writable
                ? "Writable demo"
                : "Read-only demo"}
          </span>
        </div>
      </header>
      <div className="control-shell">
        <section className="control-intro">
          <p className="eyebrow">
            <span className="dot" /> TRADE OPERATIONS &nbsp; / &nbsp; INDIA
          </p>
          <h1>Demo control</h1>
          <p className="lede">
            Choose a module to open directly in Sundaram Knitwear’s shared
            workspace. No signup or credentials required.
          </p>
        </section>
        {!ready && (
          <p className="alert">
            Demo not connected yet. The workspace owner needs to configure the
            Supabase URL and API keys.
          </p>
        )}
        <section className="control-grid" aria-label="Demo modules">
          {cards.map(
            ({
              num,
              title,
              badge,
              badgeTone,
              description,
              cta,
              next,
              secondary,
              Icon,
            }) => (
              <article className="control-card" key={num}>
                <div className="between">
                  <span className="control-icon">
                    <Icon size={20} />
                  </span>
                  <span className={`pill ${badgeTone}`}>{badge}</span>
                </div>
                <div className="control-body">
                  <p className="eyebrow">MODULE {num}</p>
                  <h2>{title}</h2>
                  <p>{description}</p>
                </div>
                <div className="control-action">
                  <Action
                    run={enterDemo}
                    title={cta}
                    secondary={secondary}
                    disabled={!ready}
                  >
                    <input type="hidden" name="next" value={next} />
                  </Action>
                </div>
              </article>
            ),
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
