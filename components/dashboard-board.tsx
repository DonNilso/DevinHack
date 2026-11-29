"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarRange,
  Columns3,
  SlidersHorizontal,
} from "lucide-react";
import { cash, label } from "@/lib/utils";
import { nextAction, type CashItem } from "@/lib/tracker";

export type BoardCard = {
  id: string;
  status: string;
  display: string;
  buyerName: string | null;
  lcNumber: string | null;
  bankName: string | null;
  product: string | null;
  amount: number | null;
  currency: string;
  days: number;
};

export function DashboardBoard({
  cards,
  cashItems,
  initialView,
  initialQuery,
  todayStart,
}: {
  cards: BoardCard[];
  cashItems: CashItem[];
  initialView: "board" | "cash";
  initialQuery: string;
  todayStart: number;
}) {
  const [view, setView] = useState<"board" | "cash">(initialView);
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    function onPopState() {
      const params = new URLSearchParams(window.location.search);
      setView(params.get("view") === "cash" ? "cash" : "board");
      setQuery(params.get("q") ?? "");
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function buildUrl(nextView: "board" | "cash", nextQuery: string) {
    const params = new URLSearchParams();
    if (nextView === "cash") params.set("view", "cash");
    else if (nextQuery.trim()) params.set("q", nextQuery.trim());
    const qs = params.toString();
    return qs ? `/?${qs}` : "/";
  }

  function switchView(next: "board" | "cash") {
    if (next === view) return;
    setView(next);
    window.history.pushState(null, "", buildUrl(next, query));
  }

  function updateQuery(next: string) {
    setQuery(next);
    window.history.replaceState(null, "", buildUrl(view, next));
  }

  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? cards.filter((c) =>
        `${c.display} ${c.buyerName ?? ""} ${c.lcNumber ?? ""}`
          .toLowerCase()
          .includes(needle),
      )
    : cards;

  return (
    <>
      <nav className="tabs">
        <a
          className={view !== "cash" ? "current" : ""}
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            switchView("board");
          }}
        >
          <Columns3 size={17} /> Applications board
        </a>
        <a
          className={view === "cash" ? "current" : ""}
          href="/?view=cash"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            switchView("cash");
          }}
        >
          <CalendarRange size={17} /> 90-day cash view
        </a>
      </nav>
      {view === "cash" ? (
        <section className="card stack">
          <p className="eyebrow">TREASURY OUTLOOK</p>
          <h2>Cash calendar</h2>
          <p>
            Draws are recorded events. Principal due dates use accepted quote
            tenor. Expected buyer payments require a payment date; LC expiry is
            not a payment promise.
          </p>
          {cashItems.length ? (
            <>
              <div className="cash-strip">
                {Array.from({ length: 13 }, (_, i) => {
                  const week = cashItems.filter(
                    (v) =>
                      Math.floor(
                        (Date.parse(v.date) - todayStart) / (7 * 86400000),
                      ) === i,
                  );
                  return (
                    <div key={i}>
                      <div
                        style={{ height: Math.min(64, week.length * 10) + 2 }}
                      />
                      <small>W{i + 1}</small>
                    </div>
                  );
                })}
              </div>
              {cashItems.map((c, i) => (
                <Link
                  key={i}
                  className="list-row between"
                  href={`/orders/${c.id}`}
                >
                  <span>
                    {c.date} · {c.kind}
                    {c.estimated ? " (est.)" : ""}
                  </span>
                  <strong className="mono">{cash(c.amount, c.currency)}</strong>
                </Link>
              ))}
            </>
          ) : (
            <p className="pin">No dated cash movements in the next 90 days.</p>
          )}
        </section>
      ) : (
        <>
          <form
            className="filter-bar"
            onSubmit={(e) => {
              e.preventDefault();
            }}
          >
            <SlidersHorizontal size={16} />
            <input
              aria-label="Filter orders"
              name="q"
              value={query}
              onChange={(e) => updateQuery(e.target.value)}
              placeholder="Filter by buyer, order or LC…"
            />
            <button type="submit" className="button secondary">
              Filter
            </button>
          </form>
          <div className="board">
            {Object.entries(nextAction).map(([status, next]) => {
              const group = filtered.filter((c) => c.status === status);
              return (
                <section className="lane" key={status}>
                  <div className="between">
                    <h3>
                      <i className={`status-dot ${status}`} />
                      {label(status)}
                    </h3>
                    <small>{group.length}</small>
                  </div>
                  {group.map((c) => (
                    <Link
                      key={c.id}
                      href={`/orders/${c.id}`}
                      className="order-card"
                    >
                      <p className="eyebrow">
                        {c.bankName ?? "NO BANK ASSIGNED"}
                      </p>
                      <h3 className="mono">{c.display}</h3>
                      <p>{c.buyerName ?? "Buyer not extracted"}</p>
                      <strong className="mono">
                        {cash(c.amount, c.currency)}
                      </strong>
                      <small>
                        {c.product ? label(c.product) : "Product pending"} ·{" "}
                        {c.days}d in status
                      </small>
                      <span>
                        {next}
                        <ArrowUpRight size={13} />
                      </span>
                    </Link>
                  ))}
                  {!group.length && <p className="empty-lane">No orders</p>}
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
