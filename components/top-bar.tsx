"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

function crumbsFor(path: string): Array<[string, string?]> {
  if (path === "/" || path === "/orders") return [["Orders"]];
  if (path === "/orders/new") return [["Orders", "/"], ["New order"]];
  if (path.startsWith("/orders/") && path.endsWith("/apply"))
    return [["Orders", "/"], ["Application"]];
  if (path.startsWith("/orders/")) return [["Orders", "/"], ["Order"]];
  if (path.startsWith("/cash")) return [["Cash"]];
  if (path.startsWith("/inbox")) return [["Inbox"]];
  if (path.startsWith("/profile") || path.startsWith("/onboard"))
    return [["Profile"]];
  if (path.startsWith("/settings")) return [["Settings"]];
  return [["Orders"]];
}

export function TopBar({ tradeName }: { tradeName: string }) {
  const path = usePathname();
  const crumbs = crumbsFor(path);
  return (
    <header className="tp-top">
      <div className="tp-crumbs">
        {crumbs.map(([label, href], i) =>
          i === crumbs.length - 1 ? (
            <span key={label} className="cur">
              {label}
            </span>
          ) : (
            <span key={label} style={{ display: "inline-flex", gap: 8 }}>
              <Link href={href ?? "/"} className="muted">
                {label}
              </Link>
              <span className="faint">/</span>
            </span>
          ),
        )}
      </div>
      <div className="tp-ws">
        <Link href="/login" className="muted" style={{ fontSize: 12 }}>
          Demo control
        </Link>
        <span>{tradeName}</span>
      </div>
    </header>
  );
}
