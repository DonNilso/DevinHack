"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import {
  Bot,
  ChevronLeft,
  FileText,
  Mail,
  MessageCircle,
  Send,
} from "lucide-react";
import { useDemoReadOnly } from "@/components/action";
import {
  sendInboxNote,
  type InboxSendState,
} from "@/app/(workspace)/inbox/actions";

export interface InboxAttachment {
  name: string;
  href?: string;
}

export interface InboxMessageItem {
  id: string;
  day: string;
  icon: "mail" | "agent" | "msg";
  dark?: boolean;
  from: string;
  to: string;
  channel: "Email" | "iMessage" | "Note";
  time: string;
  subject?: string | null;
  body: string;
  files?: InboxAttachment[];
}

export interface InboxThreadItem {
  orderId: string;
  buyerName: string;
  goods: string;
  actionHref: string;
  actionLabel: string;
  unread: boolean;
  messages: InboxMessageItem[];
}

function AvatarIcon({ kind }: { kind: "mail" | "agent" | "msg" }) {
  if (kind === "agent") return <Bot size={16} strokeWidth={1.75} />;
  if (kind === "msg") return <MessageCircle size={16} strokeWidth={1.75} />;
  return <Mail size={16} strokeWidth={1.75} />;
}

function ChannelIcon({ channel }: { channel: "Email" | "iMessage" | "Note" }) {
  if (channel === "Email") return <Mail size={12} strokeWidth={1.75} />;
  if (channel === "Note") return <FileText size={12} strokeWidth={1.75} />;
  return <MessageCircle size={12} strokeWidth={1.75} />;
}

export function InboxView({
  threads,
  initialOrderId,
}: {
  threads: InboxThreadItem[];
  initialOrderId?: string;
}) {
  const readOnly = useDemoReadOnly();
  const [selectedId, setSelectedId] = useState(
    initialOrderId && threads.some((t) => t.orderId === initialOrderId)
      ? initialOrderId
      : (threads[0]?.orderId ?? ""),
  );
  const [conversationOpen, setConversationOpen] = useState(
    Boolean(initialOrderId && selectedId === initialOrderId),
  );
  const [readIds, setReadIds] = useState<Record<string, boolean>>(() =>
    selectedId ? { [selectedId]: true } : {},
  );
  const [draft, setDraft] = useState("");
  const activeThreadRef = useRef<HTMLButtonElement>(null);
  const msgsRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<InboxSendState, FormData>(
    async (prev, fd) => {
      const res = await sendInboxNote(prev, fd);
      if (res.ok) setDraft("");
      return res;
    },
    {},
  );

  const prevInitialOrderIdRef = useRef(initialOrderId);
  useEffect(() => {
    if (initialOrderId === prevInitialOrderIdRef.current) return;
    prevInitialOrderIdRef.current = initialOrderId;
    if (initialOrderId && threads.some((t) => t.orderId === initialOrderId)) {
      setSelectedId(initialOrderId);
      setConversationOpen(true);
      setReadIds((prev) => ({ ...prev, [initialOrderId]: true }));
    }
  }, [initialOrderId, threads]);

  const active =
    threads.find((t) => t.orderId === selectedId) ?? threads[0] ?? null;

  useEffect(() => {
    const el = msgsRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [active?.orderId, active?.messages.length, conversationOpen]);

  if (!active) {
    return (
      <div className="tp-body">
        <h1>Inbox</h1>
        <p className="tp-lead">No order threads yet.</p>
      </div>
    );
  }

  let lastDay = "";

  return (
    <div className="tp-inbox" data-conversation-open={conversationOpen}>
      <div className="tp-inbox-l">
        <div
          style={{
            padding: "18px 20px 14px",
            borderBottom: "1px solid var(--line)",
          }}
        >
          <span style={{ fontSize: 18, fontWeight: 600 }}>Inbox</span>
          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
            Email, iMessage and notes, grouped by order
          </div>
        </div>

        {threads.map((th) => {
          const last = th.messages[th.messages.length - 1];
          const isUnread = th.unread && !readIds[th.orderId];
          const isActive = th.orderId === active.orderId;
          const chSummary = last?.channel ?? "Note";
          return (
            <button
              key={th.orderId}
              type="button"
              className="tp-thread"
              ref={isActive ? activeThreadRef : undefined}
              aria-current={isActive ? "true" : undefined}
              onClick={() => {
                if (!isActive) setDraft("");
                setSelectedId(th.orderId);
                setConversationOpen(true);
                setReadIds((prev) => ({ ...prev, [th.orderId]: true }));
              }}
            >
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {isUnread && (
                  <span
                    className="tp-dot"
                    style={{
                      background: "var(--blue)",
                      width: 6,
                      height: 6,
                    }}
                  />
                )}
                <span style={{ fontWeight: 600 }}>{th.buyerName}</span>
                <span
                  className="faint"
                  style={{ marginLeft: "auto", fontSize: 12 }}
                >
                  {last?.time ?? ""}
                </span>
              </span>
              <span className="muted" style={{ fontSize: 12 }}>
                {th.goods} · {chSummary}
              </span>
              <span className="pv">{last?.body ?? "No messages yet."}</span>
            </button>
          );
        })}
      </div>

      <div className="tp-conv">
        <div className="tp-prow tp-inbox-header">
          <button
            type="button"
            className="tp-btn tp-inbox-back"
            aria-label="Back to inbox"
            onClick={() => {
              flushSync(() => setConversationOpen(false));
              activeThreadRef.current?.focus();
            }}
          >
            <ChevronLeft size={18} />
          </button>
          <span className="tp-grow">
            <span
              style={{ display: "block", fontSize: 15, fontWeight: 600 }}
            >
              {active.buyerName}
            </span>
            <span className="muted" style={{ fontSize: 12 }}>
              {active.goods}
            </span>
          </span>
          <Link className="tp-btn" href={active.actionHref}>
            {active.actionLabel}
          </Link>
        </div>

        <div className="tp-msgs" ref={msgsRef}>
          {active.messages.map((m) => {
            const showDay = m.day !== lastDay;
            lastDay = m.day;
            return (
              <div key={m.id} style={{ display: "contents" }}>
                {showDay && <div className="tp-day">{m.day}</div>}
                <div className="tp-msg">
                  <span className={`tp-av${m.dark ? " dark" : ""}`}>
                    <AvatarIcon kind={m.icon} />
                  </span>
                  <div className="c">
                    <div className="h">
                      <b style={{ fontWeight: 600 }}>{m.from}</b>
                      <span className="muted" style={{ fontSize: 12 }}>
                        {m.to}
                      </span>
                      <span className="when">
                        <ChannelIcon channel={m.channel} />
                        {m.channel} · {m.time}
                      </span>
                    </div>
                    {m.subject && (
                      <div style={{ fontWeight: 500 }}>{m.subject}</div>
                    )}
                    <p>{m.body}</p>
                    {m.files && m.files.length > 0 && (
                      <div
                        style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
                      >
                        {m.files.map((f) =>
                          f.href ? (
                            <a
                              key={f.name}
                              href={f.href}
                              target="_blank"
                              rel="noreferrer"
                              className="tp-file"
                            >
                              <FileText size={13} />
                              {f.name}
                            </a>
                          ) : (
                            <span key={f.name} className="tp-file">
                              <FileText size={13} />
                              {f.name}
                            </span>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <form ref={formRef} action={action} className="tp-composer">
          <input type="hidden" name="orderId" value={active.orderId} />
          <label htmlFor="inbox-reply" className="sr-only">
            Message
          </label>
          <textarea
            id="inbox-reply"
            name="body"
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                if (!pending && !readOnly && draft.trim()) {
                  formRef.current?.requestSubmit();
                }
              }
            }}
            placeholder={`Add a note about ${active.buyerName.split(" ")[0]}…`}
            disabled={pending || readOnly}
          />
          <div className="cb">
            <span
              className="muted"
              style={{
                fontSize: 12,
                color: state.error ? "var(--red)" : undefined,
              }}
            >
              {state.error
                ? state.error
                : readOnly
                  ? "Demo is read-only (set DEMO_ALLOW_WRITES=true to post messages)"
                  : "Posts a workspace note on this order · ⌘Enter to send"}
            </span>
            <button
              className="tp-btn primary"
              type="submit"
              disabled={pending || readOnly || !draft.trim()}
            >
              <Send size={15} />
              {pending ? "Sending…" : "Send"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
