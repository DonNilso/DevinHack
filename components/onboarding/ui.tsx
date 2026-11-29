"use client";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Clock3,
  LoaderCircle,
} from "lucide-react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import type { Result } from "@/components/action";
import type { Run } from "./types";

export type Tone = "green" | "amber" | "red" | "blue" | "grey";
const icons = {
  green: CircleCheck,
  amber: Clock3,
  red: CircleAlert,
  blue: LoaderCircle,
  grey: CircleDashed,
};
export function ToneIcon({ tone, size = 18 }: { tone: Tone; size?: number }) {
  const Icon = icons[tone];
  return (
    <Icon
      size={size}
      aria-hidden
      className={`ob-tone-${tone} ${tone === "blue" ? "ob-spin" : ""}`}
    />
  );
}
export function Status({
  tone,
  children,
}: {
  tone: Tone;
  children: ReactNode;
}) {
  return (
    <span className={`pill ob-status ${tone === "grey" ? "" : tone}`}>
      <ToneIcon tone={tone} size={13} />
      {children}
    </span>
  );
}
export function Heading({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="ob-heading">
      <h1>{title}</h1>
      <p>{children}</p>
    </header>
  );
}
export function Nav({
  onBack,
  next,
  hint,
  finishLaterHref = "/profile",
}: {
  onBack?: () => void;
  next: ReactNode;
  hint?: ReactNode;
  finishLaterHref?: string | null;
}) {
  return (
    <footer className="ob-nav">
      <div className="ob-nav-left">
        {onBack ? (
          <button type="button" className="button secondary" onClick={onBack}>
            <ArrowLeft size={16} /> Back
          </button>
        ) : null}
        {finishLaterHref && (
          <Link href={finishLaterHref} className="ob-finish-later">
            Saved · Finish later
          </Link>
        )}
      </div>
      <div className="ob-nav-next">
        {hint && <span className="ob-nav-hint">{hint}</span>}
        {next}
      </div>
    </footer>
  );
}
export function Next({
  children,
  pending,
  ...props
}: React.ComponentProps<"button"> & { pending?: boolean }) {
  return (
    <button
      className="button ob-primary"
      {...props}
      disabled={props.disabled || pending}
    >
      {pending ? (
        <>
          <LoaderCircle size={16} className="ob-spin" /> Working…
        </>
      ) : (
        <>
          {children} <ArrowRight size={16} />
        </>
      )}
    </button>
  );
}
export function Problem({
  title,
  children,
  detail,
  tone = "red",
}: {
  title: string;
  children?: ReactNode;
  detail?: string;
  tone?: "red" | "amber";
}) {
  return (
    <div role="alert" className={`ob-problem ob-problem-${tone}`}>
      <ToneIcon tone={tone} />
      <div>
        <strong>{title}</strong>
        {children && <p>{children}</p>}
        {detail && <small>Details: {detail}</small>}
      </div>
    </div>
  );
}
export async function call(run: Run, fields: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  try {
    return ((await run({}, data)) ?? {}) as Result;
  } catch (e) {
    unstable_rethrow(e);
    return {
      error: "Could not reach the server. Nothing was saved or confirmed.",
    } as Result;
  }
}
