"use client";
import {
  createContext,
  useContext,
  useActionState,
  type ReactNode,
} from "react";
import { Button } from "./ui/button";
export type Result = { error?: string; notice?: string };
const DemoReadOnly = createContext(false);
export function useDemoReadOnly() {
  return useContext(DemoReadOnly);
}
export function DemoAccess({
  readOnly,
  children,
}: {
  readOnly: boolean;
  children: ReactNode;
}) {
  return <DemoReadOnly value={readOnly}>{children}</DemoReadOnly>;
}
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
  const readOnly = useContext(DemoReadOnly);
  return (
    <form action={action} className="stack">
      {children}
      <Button secondary={secondary} disabled={pending || disabled || readOnly}>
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
