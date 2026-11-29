import { CashPlanner } from "@/components/cash-planner";
import { getDashboardData } from "@/lib/cache";
import { session } from "@/lib/db";

export default async function CashPage() {
  const { role, bankId } = await session();
  const { orders, apps } = await getDashboardData(role, bankId);
  const nord = orders.find((o) =>
    (o.buyer_name ?? "").toLowerCase().includes("nordhafen"),
  );
  const nordApplied = Boolean(
    nord &&
      (["applied", "quoted", "accepted", "funded", "shipped"].includes(
        nord.status,
      ) ||
        apps.some((a) => a.order_id === nord.id && a.status !== "draft")),
  );
  return <CashPlanner nordApplied={nordApplied} />;
}
