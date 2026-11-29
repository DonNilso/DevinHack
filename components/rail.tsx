"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Command,
  Layers3,
  LayoutDashboard,
  Files,
  Inbox,
  ScanLine,
  UserRound,
  Settings,
  Landmark,
} from "lucide-react";
import type { Role } from "@/lib/db";
export function Rail({ role }: { role: Role }) {
  const items = [
    { url: "/", name: "Dashboard", Icon: LayoutDashboard },
    {
      url: "/orders",
      name: role === "bank" ? "Applications" : "Orders",
      Icon: role === "bank" ? Landmark : Files,
    },
    { url: "/inbox", name: "Inbox", Icon: Inbox },
    ...(role === "analyst"
      ? [{ url: "/review", name: "Review", Icon: ScanLine }]
      : []),
    ...(role === "exporter"
      ? [{ url: "/profile", name: "Profile", Icon: UserRound }]
      : []),
    { url: "/settings", name: "Settings", Icon: Settings },
  ];
  const path = usePathname(),
    dialog = useRef<HTMLDialogElement>(null),
    [q, setQ] = useState("");
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else dialog.current?.showModal();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <>
      <nav className="rail" aria-label="Workspace">
        <Link href="/" className="mark" aria-label="Tradepassport">
          <Layers3 />
        </Link>
        {items.map(({ url, name, Icon }) => (
          <Link
            key={url}
            href={url}
            className={`rail-item ${path === url || (url !== "/" && path.startsWith(url + "/")) ? "active" : ""}`}
            aria-label={name}
            title={name}
          >
            <Icon />
            <span>{name}</span>
          </Link>
        ))}
        <button
          className="rail-item palette-key"
          aria-label="Command palette"
          onClick={() => dialog.current?.showModal()}
        >
          <Command />
        </button>
      </nav>
      <dialog ref={dialog}>
        <div className="between">
          <strong>Go to workspace</strong>
          <button onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <input
          aria-label="Search pages"
          placeholder="Search pages…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {items
          .filter((x) => x.name.toLowerCase().includes(q.toLowerCase()))
          .map((x) => (
            <Link
              key={x.url}
              href={x.url}
              onClick={() => dialog.current?.close()}
            >
              {x.name}
            </Link>
          ))}
      </dialog>
    </>
  );
}
