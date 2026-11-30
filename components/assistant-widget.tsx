"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUp, Bot, X } from "lucide-react";
import {
  askAssistant,
  type AssistantTurn,
} from "@/app/(workspace)/assistant/actions";

const STORAGE_KEY = "tp-assistant-chat";
const GREETING =
  "Hi! I'm the Tradepassport assistant, the same one you can text on iMessage. Ask me about your orders, quotes or cash, or anything else.";

type Turn = AssistantTurn & { error?: boolean };

function loadTurns(): Turn[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(-40) : [];
  } catch {
    return [];
  }
}

export function AssistantWidget() {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  // Restore this tab's conversation, and only save after it has loaded so
  // the empty initial state never overwrites it.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setTurns(loadTurns());
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(turns));
    } catch {}
  }, [turns, loaded]);
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns, pending, open]);
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  function close() {
    launcherRef.current?.focus();
    setOpen(false);
  }

  function send() {
    const message = draft.trim();
    if (!message || pending) return;
    const history = turns
      .filter((t) => !t.error)
      .map(({ role, content }) => ({ role, content }));
    setTurns((prev) => [...prev, { role: "user", content: message }]);
    setDraft("");
    startTransition(async () => {
      const res = await askAssistant(message, history).catch(() => ({
        error: "Sorry, I couldn't answer that just now. Please try again.",
        reply: undefined,
        edited: false,
      }));
      setTurns((prev) => [
        ...prev,
        res.reply
          ? { role: "assistant", content: res.reply }
          : {
              role: "assistant",
              content: res.error ?? "Something went wrong.",
              error: true,
            },
      ]);
      if (res.edited) router.refresh();
    });
  }

  return (
    <div
      className={`tp-assist${path.startsWith("/inbox") ? " tp-assist-raised" : ""}`}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") close();
      }}
    >
      {open && (
        <section
          className="tp-assist-panel"
          role="dialog"
          aria-label="Tradepassport assistant"
        >
          <header className="tp-assist-head">
            <span className="tp-assist-avatar">
              <Bot size={15} strokeWidth={1.75} />
            </span>
            <div>
              <strong>Assistant</strong>
              <span>Same as your iMessage line</span>
            </div>
            <button
              type="button"
              className="tp-assist-close"
              aria-label="Close chat"
              onClick={close}
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </header>
          <div className="tp-assist-list" ref={listRef} aria-live="polite">
            <p className="tp-assist-msg bot">{GREETING}</p>
            {turns.map((t, i) => (
              <p
                key={i}
                className={`tp-assist-msg ${t.role === "user" ? "me" : "bot"}${t.error ? " err" : ""}`}
              >
                {t.content}
              </p>
            ))}
            {pending && (
              <p className="tp-assist-msg bot tp-assist-typing" aria-label="Assistant is typing">
                <span />
                <span />
                <span />
              </p>
            )}
          </div>
          <form
            className="tp-assist-form"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={draft}
              maxLength={2000}
              placeholder="Message the assistant"
              aria-label="Message the assistant"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={pending || !draft.trim()}
            >
              <ArrowUp size={16} strokeWidth={2} />
            </button>
          </form>
        </section>
      )}
      <button
        ref={launcherRef}
        type="button"
        className="tp-assist-launch"
        aria-label={open ? "Close chat" : "Chat with the assistant"}
        aria-expanded={open}
        onClick={open ? close : () => setOpen(true)}
      >
        {open ? (
          <X size={20} strokeWidth={1.75} />
        ) : (
          <Bot size={20} strokeWidth={1.75} />
        )}
      </button>
    </div>
  );
}
