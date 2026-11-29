import { Rail } from "@/components/rail";
import { session } from "@/lib/db";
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
          <span>{user.email}</span>
        </header>
        <main className="content">{children}</main>
      </div>
    </>
  );
}
