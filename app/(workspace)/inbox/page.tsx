import {
  InboxView,
  type InboxAttachment,
  type InboxMessageItem,
  type InboxThreadItem,
} from "@/components/inbox-view";
import { getInboxThreadsData } from "@/lib/cache";
import { session } from "@/lib/db";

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
  const {
    orders,
    messages: allMessages,
    docs: allDocs,
    recs: allRecs,
    apps: allApps,
  } = await getInboxThreadsData();

  const threadsWithSort = orders.map((o) => {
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
            name: lcDoc.file_name ?? "LC.pdf",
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
          : m.channel === "note" || m.channel === "in_app"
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
        .map((d) => ({
          name: d.file_name ?? "document.pdf",
          href: `/api/document/${d.id}`,
        }));
      const files: InboxAttachment[] | undefined =
        msgAppId && m.direction === "outbound" && appFiles.length > 0
          ? appFiles
          : undefined;
      const recipient =
        typeof m.to_address === "string" && m.to_address
          ? m.to_address
          : typeof parsedObj?.recipient === "string" && parsedObj.recipient
            ? parsedObj.recipient
            : null;
      const toLabel =
        ch === "Note"
          ? "workspace note"
          : recipient
            ? `to ${recipient}`
            : ch === "iMessage"
              ? m.direction === "inbound"
                ? "to Tradepassport"
                : "to you"
              : m.direction === "inbound"
                ? "to you"
                : "to bank";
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
        to: toLabel,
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
    const lastActivityIso =
      orderMsgs[orderMsgs.length - 1]?.created_at ??
      rec?.created_at ??
      o.created_at;

    const thread: InboxThreadItem = {
      orderId: o.id,
      buyerName,
      goods,
      actionHref: isRisky ? `/orders/${o.id}` : `/orders/${o.id}/apply`,
      actionLabel: isRisky
        ? "See problems"
        : sentApp
          ? "View application"
          : "Finance this",
      unread,
      messages: items,
    };

    return {
      thread,
      sortKey: lastActivityIso ? new Date(lastActivityIso).getTime() : 0,
    };
  });

  const threads: InboxThreadItem[] = threadsWithSort
    .sort((a, b) => b.sortKey - a.sortKey)
    .map((entry) => entry.thread);

  return <InboxView threads={threads} initialOrderId={selectedOrder} />;
}
