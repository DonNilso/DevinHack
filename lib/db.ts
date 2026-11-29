import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { demoConfigured } from "./config";
import { demoAccount, DEMO_ENTRY_COOKIE } from "./demo-account";
export const db = cache(async () => (await session()).client);
export { admin } from "./supabase";
export function checked<T>(r: {
  data: T;
  error: { message: string } | null;
}): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}
export type Role = "exporter" | "analyst" | "bank";
export const session = cache(async () => {
  if (
    !demoConfigured() ||
    (await cookies()).get(DEMO_ENTRY_COOKIE)?.value !== "entered"
  )
    redirect("/login");
  return {
    ...(await demoAccount()),
    role: "exporter" as Role,
    bankId: null as string | null,
  };
});
export async function requireRole(role: Role) {
  const ctx = await session();
  if (ctx.role !== role) redirect("/");
  return ctx;
}
export const myExporter = cache(async () => {
  const { client } = await requireRole("exporter");
  return checked(await client.from("exporters").select("*").maybeSingle());
});
