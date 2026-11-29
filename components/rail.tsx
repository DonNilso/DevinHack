"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ShipMark } from "@/components/brand";
import {
  Columns3,
  Inbox,
  TrendingUp,
  UserRound,
} from "lucide-react";

export function Rail({
  ordersBadge = 0,
  inboxBadge = 0,
  initials = "RS",
}: {
  ordersBadge?: number;
  inboxBadge?: number;
  initials?: string;
}) {
  const path = usePathname();
  const items = [
    {
      url: "/",
      name: "Orders",
      Icon: Columns3,
      badge: ordersBadge,
      active: path === "/" || path.startsWith("/orders"),
    },
    {
      url: "/cash",
      name: "Cash",
      Icon: TrendingUp,
      badge: 0,
      active: path === "/cash" || path.startsWith("/cash/"),
    },
    {
      url: "/inbox",
      name: "Inbox",
      Icon: Inbox,
      badge: inboxBadge,
      active: path === "/inbox" || path.startsWith("/inbox/"),
    },
    {
      url: "/profile",
      name: "Profile",
      Icon: UserRound,
      badge: 0,
      active:
        path === "/profile" ||
        path.startsWith("/profile/") ||
        path === "/onboard",
    },
  ];

  return (
    <nav className="tp-rail" aria-label="Sections">
      <Link href="/" className="tp-mark" aria-label="Tradepassport">
        <ShipMark size={34} />
      </Link>
      {items.map(({ url, name, Icon, badge, active }) => (
        <Link
          key={url}
          href={url}
          className="tp-nav"
          aria-current={active ? "page" : undefined}
        >
          <span className="tp-box">
            <Icon size={22} strokeWidth={1.6} />
            {badge > 0 && <span className="tp-badge">{badge}</span>}
          </span>
          {name}
        </Link>
      ))}
      <div className="tp-grow" />
      <Link
        href="/settings"
        className="tp-avatar"
        title="Account settings"
        aria-label="Account settings"
      >
        {initials}
      </Link>
    </nav>
  );
}
