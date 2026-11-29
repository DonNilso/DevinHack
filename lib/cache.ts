import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { checked, type Role } from "./db";
import { demoAccount } from "./demo-account";

export const WORKSPACE_CACHE_TAG = "workspace";
const WORKSPACE_TTL_SECONDS = 300;
const cacheOptions = {
  revalidate: WORKSPACE_TTL_SECONDS,
  tags: [WORKSPACE_CACHE_TAG],
};

export function invalidateWorkspaceCache() {
  try {
    revalidateTag(WORKSPACE_CACHE_TAG, { expire: 0 });
  } catch (e) {
    if (
      !(e instanceof Error) ||
      !e.message.includes("static generation store missing")
    )
      throw e;
  }
}

export const getExporterProfile = unstable_cache(
  async () => {
    const { client } = await demoAccount();
    return checked(await client.from("exporters").select("*").maybeSingle());
  },
  ["workspace-exporter"],
  cacheOptions,
);

export const getDashboardData = unstable_cache(
  async (role: Role, bankId: string | null) => {
    const { client } = await demoAccount();
    let appQuery = client.from("applications").select("*");
    if (role === "bank") appQuery = appQuery.eq("bank_id", bankId);
    const [appResult, expResult, banksResult, initialOrdersResult] =
      await Promise.all([
        appQuery,
        role === "exporter"
          ? client.from("exporters").select("*").maybeSingle()
          : null,
        client.from("banks").select("id,name"),
        role !== "bank"
          ? client
              .from("orders")
              .select("*")
              .order("created_at", { ascending: false })
          : null,
      ]);
    const apps = checked(appResult) ?? [],
      exp = expResult ? checked(expResult) : null,
      banks = checked(banksResult) ?? [];
    const orders =
      role === "bank"
        ? apps.length
          ? (checked(
              await client
                .from("orders")
                .select("*")
                .in(
                  "id",
                  apps.map((a) => a.order_id),
                )
                .order("created_at", { ascending: false }),
            ) ?? [])
          : []
        : (checked(initialOrdersResult!) ?? []);
    const ids = orders.map((o) => o.id);
    const [events, recs, quotes] = await Promise.all([
      ids.length
        ? client.from("order_events").select("*").in("order_id", ids)
        : Promise.resolve({ data: [], error: null }),
      ids.length
        ? client
            .from("recommendations")
            .select("order_id,recommended_product,options,rationale")
            .in("order_id", ids)
        : Promise.resolve({ data: [], error: null }),
      apps.length
        ? client
            .from("quotes")
            .select("*")
            .in(
              "application_id",
              apps.map((a) => a.id),
            )
        : Promise.resolve({ data: [], error: null }),
    ]).then((r) => r.map((v) => checked(v) ?? []));
    return { apps, exp, banks, orders, events, recs, quotes };
  },
  ["workspace-dashboard"],
  cacheOptions,
);

export const getOrdersListData = unstable_cache(
  async (role: Role, bankId: string | null) => {
    const { client } = await demoAccount();
    if (role === "bank") {
      return (
        checked(
          await client
            .from("applications")
            .select("*")
            .eq("bank_id", bankId)
            .order("created_at", { ascending: false }),
        ) ?? []
      );
    }
    return (
      checked(
        await client
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false }),
      ) ?? []
    );
  },
  ["workspace-orders-list"],
  cacheOptions,
);

export const getOrderDossierData = unstable_cache(
  async (id: string, role: Role) => {
    const { client } = await demoAccount();
    const [
      orderRes,
      screeningsRes,
      recRes,
      docsRes,
      eventsRes,
      appsRes,
      expRes,
    ] = await Promise.all([
      client.from("orders").select("*").eq("id", id).maybeSingle(),
      client
        .from("screenings")
        .select("*")
        .eq("order_id", id)
        .order("checked_at", { ascending: false }),
      client
        .from("recommendations")
        .select("*")
        .eq("order_id", id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from("documents")
        .select("*")
        .eq("order_id", id)
        .order("created_at", { ascending: false }),
      client
        .from("order_events")
        .select("*")
        .eq("order_id", id)
        .order("created_at", { ascending: false }),
      client
        .from("applications")
        .select("*")
        .eq("order_id", id)
        .order("created_at", { ascending: false }),
      role === "exporter"
        ? client.from("exporters").select("*").maybeSingle()
        : null,
    ]);
    const order = checked(orderRes);
    if (!order) return null;
    return {
      order,
      screenings: checked(screeningsRes) ?? [],
      recommendation: checked(recRes),
      docs: checked(docsRes) ?? [],
      events: checked(eventsRes) ?? [],
      apps: checked(appsRes) ?? [],
      exp: expRes ? checked(expRes) : null,
    };
  },
  ["workspace-order-dossier"],
  cacheOptions,
);

export const getInboxData = unstable_cache(
  async (selectedOrderId: string | null) => {
    const { client } = await demoAccount();
    const orders =
        checked(
          await client
            .from("orders")
            .select("*")
            .order("created_at", { ascending: false }),
        ) ?? [],
      order = selectedOrderId
        ? orders.find((v) => v.id === selectedOrderId)
        : orders[0];
    const [messagesRes, appsRes, recRes] = order
      ? await Promise.all([
          client
            .from("messages")
            .select("*")
            .eq("order_id", order.id)
            .order("created_at"),
          client.from("applications").select("*").eq("order_id", order.id),
          client
            .from("recommendations")
            .select("checklist")
            .eq("order_id", order.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
          { data: null, error: null },
        ];
    const messages = checked(messagesRes) ?? [],
      apps = checked(appsRes) ?? [],
      rec = checked(recRes);
    const quotes = apps.length
      ? (checked(
          await client
            .from("quotes")
            .select("*")
            .in(
              "application_id",
              apps.map((a) => a.id),
            )
            .order("created_at", { ascending: false }),
        ) ?? [])
      : [];
    return { orders, order: order ?? null, messages, apps, rec, quotes };
  },
  ["workspace-inbox"],
  cacheOptions,
);

export const getInboxThreadsData = unstable_cache(
  async () => {
    const { client } = await demoAccount();
    const orders =
      checked(
        await client
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false }),
      ) ?? [];
    const ids = orders.map((o) => o.id);
    const [messagesRes, docsRes, recsRes, appsRes] = ids.length
      ? await Promise.all([
          client
            .from("messages")
            .select("*")
            .in("order_id", ids)
            .order("created_at", { ascending: true }),
          client
            .from("documents")
            .select("id,order_id,file_name,kind,created_at")
            .in("order_id", ids)
            .order("created_at", { ascending: true }),
          client
            .from("recommendations")
            .select("order_id,rationale,created_at")
            .in("order_id", ids),
          client
            .from("applications")
            .select("id,order_id,status,sent_at,form_document_id")
            .in("order_id", ids),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
          { data: [], error: null },
          { data: [], error: null },
        ];
    return {
      orders,
      messages: checked(messagesRes) ?? [],
      docs: checked(docsRes) ?? [],
      recs: checked(recsRes) ?? [],
      apps: checked(appsRes) ?? [],
    };
  },
  ["workspace-inbox-threads"],
  cacheOptions,
);

export const getShellMeta = unstable_cache(
  async () => {
    const { client } = await demoAccount();
    const [expRes, ordersRes, msgsRes] = await Promise.all([
      client.from("exporters").select("trade_name,legal_name").maybeSingle(),
      client.from("orders").select("id,status"),
      client.from("messages").select("order_id,read_at,direction"),
    ]);
    const exp = checked(expRes);
    const orders = checked(ordersRes) ?? [];
    const msgs = checked(msgsRes) ?? [];
    const ordersReadyCount = orders.filter((o) =>
      ["uploaded", "recommended", "in_review", "returned"].includes(o.status),
    ).length;
    const unreadOrders = new Set(
      msgs
        .filter((m) => m.direction === "inbound" && !m.read_at)
        .map((m) => m.order_id),
    );
    return {
      tradeName: exp?.trade_name || exp?.legal_name || "Sundaram Knitwear",
      ordersReadyCount,
      inboxUnreadCount: unreadOrders.size,
    };
  },
  ["workspace-shell-meta"],
  cacheOptions,
);

export const getProfileData = unstable_cache(
  async () => {
    const { client } = await demoAccount();
    const exporter = checked(
      await client.from("exporters").select("*").maybeSingle(),
    );
    if (!exporter) return null;
    const [screeningsRes, sourcesRes] = await Promise.all([
      client
        .from("screenings")
        .select("*")
        .eq("exporter_id", exporter.id)
        .order("checked_at", { ascending: false }),
      client
        .from("data_sources")
        .select("*")
        .eq("exporter_id", exporter.id)
        .order("created_at", { ascending: true }),
    ]);
    return {
      exporter,
      screenings: checked(screeningsRes) ?? [],
      sources: checked(sourcesRes) ?? [],
    };
  },
  ["workspace-profile"],
  cacheOptions,
);

export const getReviewQueueData = unstable_cache(
  async () => {
    const { client } = await demoAccount();
    return (
      checked(
        await client
          .from("reviews")
          .select("*, orders!inner(*)")
          .eq("status", "pending")
          .eq("orders.status", "in_review")
          .in("orders.risk_level", ["medium", "high"])
          .order("created_at"),
      ) ?? []
    );
  },
  ["workspace-review-queue"],
  cacheOptions,
);
