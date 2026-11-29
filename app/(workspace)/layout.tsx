import "@/app/workspace.css";
import { Rail } from "@/components/rail";
import { TopBar } from "@/components/top-bar";
import { DemoAccess } from "@/components/action";
import { AssistantWidget } from "@/components/assistant-widget";
import { session } from "@/lib/db";
import { getShellMeta } from "@/lib/cache";
import { demoWritesEnabled } from "@/lib/demo-policy";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await session();
  const meta = await getShellMeta();
  const initials = "RS";

  return (
    <div className="tp-app">
      <Rail
        ordersBadge={meta.ordersReadyCount}
        inboxBadge={meta.inboxUnreadCount}
        initials={initials}
      />
      <div className="tp-main">
        <TopBar tradeName={meta.tradeName} />
        <div className="tp-view">
          <DemoAccess readOnly={!demoWritesEnabled()}>{children}</DemoAccess>
        </div>
      </div>
      <AssistantWidget />
    </div>
  );
}
