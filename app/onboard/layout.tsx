import Link from "next/link";
import { Brand } from "@/components/brand";
import { DemoAccess } from "@/components/action";
import { session } from "@/lib/db";
import { demoWritesEnabled } from "@/lib/demo-policy";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
export const metadata = { title: "Exporter onboarding · Tradepassport" };

export default async function OnboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await session();
  return (
    <div className="ob-shell">
      <header>
        <div className="ob-shell-brand">
          <Link href="/" className="ob-brand-link" aria-label="Tradepassport">
            <Brand />
          </Link>
          <span className="eyebrow">EXPORTER ONBOARDING</span>
        </div>
        <Link href="/" className="ob-exit-link">
          Back to workspace
        </Link>
      </header>
      <main>
        <DemoAccess readOnly={!demoWritesEnabled()}>{children}</DemoAccess>
      </main>
    </div>
  );
}
