"use client";
import { useActionState, type ReactNode } from "react";
import { Button } from "./ui/button";
export type Result = { error?: string; notice?: string };
export function Action({
  run,
  children,
  title,
  secondary,
  disabled,
}: {
  run: (state: Result, data: FormData) => Promise<Result>;
  children?: ReactNode;
  title: string;
  secondary?: boolean;
  disabled?: boolean;
}) {
  const [result, action, pending] = useActionState(run, {});
  return (
    <form action={action} className="stack">
      {children}
      <Button secondary={secondary} disabled={pending || disabled}>
        {pending ? "Working…" : title}
      </Button>
      {result.error && (
        <p role="alert" className="alert">
          {result.error}
        </p>
      )}
      {result.notice && (
        <p role="status" className="notice">
          {result.notice}
        </p>
      )}
    </form>
  );
}
