import {
  InboxView,
  type InboxAttachment,
  type InboxMessageItem,
  type InboxThreadItem,
} from "@/components/inbox-view";
import { checked, db, session } from "@/lib/db";

function titleCaseBuyer(name: string): string {
  if (!name) return "Buyer";
  if (name === name.toUpperCase()) {
    return name
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .replace(/\bGmbh\b/g, "GmbH")
      .replace(/\bBv\b/g, "BV")
      .replace(/\bSarl\b/g, "SARL");
  }
  return name;
}

function fmtDay(iso: string | null | undefined): string {
  if (!iso) return "Today";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Today";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });
}

export default async function Inbox({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  await session();
  const { order: selectedOrder } = await searchParams;
  const client = await db();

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
          .select("id,order_id,filename,kind,created_at")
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

  const allMessages = checked(messagesRes) ?? [];
  const allDocs = checked(docsRes) ?? [];
  const allRecs = checked(recsRes) ?? [];
  const allApps = checked(appsRes) ?? [];

  const threads: InboxThreadItem[] = orders.map((o) => {
    const buyerName = titleCaseBuyer(o.buyer_name ?? "Buyer");
    const goods = (o.goods_description ?? "Export order").split(",")[0].trim();
    const orderMsgs = allMessages.filter((m) => m.order_id === o.id);
    const orderDocs = allDocs.filter((d) => d.order_id === o.id);
    const rec = allRecs.find((r) => r.order_id === o.id);
    const sentApp = allApps.find(
      (a) => a.order_id === o.id && a.status !== "draft",
    );
    const isRisky =
      o.risk_level === "high" ||
      o.status === "in_review" ||
      (Array.isArray(o.discrepancies) && o.discrepancies.length > 0);

    const items: InboxMessageItem[] = [];

    // Initial LC upload entry (only when an LC or contract PDF exists)
    const lcDoc = orderDocs.find((d) => d.kind === "lc" || d.kind === "contract");
    if (lcDoc) {
      items.push({
        id: `upload-${o.id}`,
        day: fmtDay(o.created_at),
        icon: "mail",
        from: "You",
        to: "to orders@sundaram.tradepassport.dev",
        channel: "Email",
        time: fmtTime(o.created_at),
        body: `${buyerName.split(" ")[0]} LC attached.`,
        files: [
          {
            name: lcDoc.filename,
            href: `/api/document/${lcDoc.id}`,
          },
        ],
      });
    } else if (orderMsgs.length === 0) {
      items.push({
        id: `created-${o.id}`,
        day: fmtDay(o.created_at),
        icon: "msg",
        from: "You",
        to: "note",
        channel: "Note",
        time: fmtTime(o.created_at),
        body: `Order for ${buyerName} entered manually.`,
      });
    }

    // Agent note from recommendation / screening
    if (rec?.rationale) {
      items.push({
        id: `rec-${o.id}`,
        day: fmtDay(rec.created_at ?? o.created_at),
        icon: "agent",
        dark: true,
        from: "Tradepassport",
        to: isRisky ? "to you" : "note",
        channel: isRisky ? "iMessage" : "Note",
        time: fmtTime(rec.created_at ?? o.created_at),
        body: rec.rationale,
      });
    }

    // Real persisted messages (email, iMessage, notes)
    for (const m of orderMsgs) {
      const ch: "Email" | "iMessage" | "Note" =
        m.channel === "imessage"
          ? "iMessage"
          : m.channel === "note"
            ? "Note"
            : "Email";
      const isAgent = m.sender_type === "agent";
      const isExporter = m.sender_type === "exporter";
      const parsedObj =
        m.parsed && typeof m.parsed === "object"
          ? (m.parsed as Record<string, unknown>)
          : null;
      const msgAppId =
        m.application_id ??
        (typeof parsedObj?.application_id === "string"
          ? parsedObj.application_id
          : null);
      const msgApp = msgAppId
        ? allApps.find((a) => a.id === msgAppId)
        : undefined;
      const formDoc = msgApp?.form_document_id
        ? orderDocs.find((d) => d.id === msgApp.form_document_id)
        : undefined;
      const appFiles = [formDoc, lcDoc]
        .filter((d): d is NonNullable<typeof d> => Boolean(d))
        .map((d) => ({ name: d.filename, href: `/api/document/${d.id}` }));
      const files: InboxAttachment[] | undefined =
        msgAppId && m.direction === "outbound" && appFiles.length > 0
          ? appFiles
          : undefined;
      items.push({
        id: m.id,
        day: fmtDay(m.created_at),
        icon: isAgent ? "agent" : ch === "Email" ? "mail" : "msg",
        dark: isAgent,
        from: isAgent
          ? "Tradepassport"
          : isExporter
            ? "You"
            : (m.from_address ?? "Bank"),
        to: m.to_address ? `to ${m.to_address}` : m.direction,
        channel: ch,
        time: fmtTime(m.created_at),
        subject: m.subject,
        body: m.body ?? "",
        files,
      });
    }

    const unread = orderMsgs.some(
      (m) => m.direction === "inbound" && !m.read_at,
    );

    return {
      orderId: o.id,
      buyerName,
      goods,
      actionHref: isRisky ? "/" : `/orders/${o.id}/apply`,
      actionLabel: isRisky
        ? "See problems"
        : sentApp
          ? "View application"
          : "Finance this",
      unread,
      messages: items,
    };
  });

  return <InboxView threads={threads} initialOrderId={selectedOrder} />;
}
