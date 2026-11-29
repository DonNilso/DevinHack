import Link from "next/link";
import { Rail } from "@/components/rail";
import { session } from "@/lib/db";
import { DemoAccess } from "@/components/action";
import { demoWritesEnabled } from "@/lib/demo-policy";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { role, user } = await session();
  return (
    <>
      <Rail role={role} />
      <div className="workspace">
        <header className="top">
          <strong>
            Tradepassport <span>/ {role} workspace</span>
          </strong>
          <div className="between">
            <Link className="text-link" href="/login">
              Demo control
            </Link>
            <span>{user.email}</span>
          </div>
        </header>
        <main className="content">
          <p className="footnote" style={{ margin: "0 0 20px" }}>
            {demoWritesEnabled()
              ? "Shared demo · Changes affect the Sundaram workspace."
              : "Read-only demo · Explore Sundaram’s orders, inbox and profile."}
          </p>
          <DemoAccess readOnly={!demoWritesEnabled()}>{children}</DemoAccess>
        </main>
      </div>
    </>
  );
}
