import { notFound } from "next/navigation";
import { Brand } from "@/components/brand";
import { clampStep } from "@/lib/onboarding";
import { Preview } from "./preview";
export const metadata = { title: "Onboarding preview · Tradepassport" };
// Development-only review surface. It uses no session, database or provider
// and does not exist in production builds.
export default async function OnboardingPreview({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <div className="ob-shell">
      <header>
        <Brand />
        <span className="eyebrow">
          EXPORTER ONBOARDING &nbsp;/&nbsp; PREVIEW
        </span>
      </header>
      <main>
        <Preview step={clampStep((await searchParams).step)} />
      </main>
    </div>
  );
}
