import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { env, hasAuth } from "./config";
export const db = cache(async () => {
  const jar = await cookies();
  return createServerClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (items) => {
          try {
            for (const { name, value, options } of items)
              jar.set(name, value, options);
          } catch {
            /* Proxy persists refreshed cookies during rendering. */
          }
        },
      },
    },
  );
});
export const admin = () =>
  createClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
export function checked<T>(r: {
  data: T;
  error: { message: string } | null;
}): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}
export type Role = "exporter" | "analyst" | "bank";
export const session = cache(async () => {
  if (!hasAuth()) redirect("/login");
  const client = await db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect("/login");
  const profile = checked(
    await client
      .from("profiles")
      .select("id,role,bank_id")
      .eq("id", user.id)
      .single(),
  );
  if (!profile || !["exporter", "analyst", "bank"].includes(profile.role))
    throw new Error("No workspace role is assigned to this account.");
  return {
    client,
    user,
    role: profile.role as Role,
    bankId: profile.bank_id as string | null,
  };
});
export async function requireRole(role: Role) {
  const ctx = await session();
  if (ctx.role !== role)
    throw new Error("This action is not available for your workspace role.");
  return ctx;
}
export const myExporter = cache(async () => {
  const { client } = await requireRole("exporter");
  return checked(await client.from("exporters").select("*").maybeSingle());
});
