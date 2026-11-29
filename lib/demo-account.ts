import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { env } from "./config";

export const DEMO_ENTRY_COOKIE = "tradepassport-demo";
const email = "sundaram@demo.tradepassport.dev";

async function openAccount() {
  const client = createClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: env("DEMO_PASSWORD"),
  });
  if (error || !data.session || data.user?.email !== email)
    throw new Error(
      "The demo account is unavailable. Check its Supabase configuration.",
    );
  return {
    client,
    user: data.user,
    expiresAt: data.session.expires_at! * 1000,
  };
}

// Visitors share this exporter, not its Supabase access or refresh tokens.
let cached: Awaited<ReturnType<typeof openAccount>> | undefined;
let pending: ReturnType<typeof openAccount> | undefined;
export const demoAccount = cache(async () => {
  if (!cached || cached.expiresAt <= Date.now() + 60_000) {
    pending ??= openAccount()
      .then((value) => (cached = value))
      .finally(() => {
        pending = undefined;
      });
    await pending;
  }
  const { client, user } = cached!;
  const { data, error } = await client
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (error || data?.role !== "exporter")
    throw new Error("Demo access requires the seeded exporter profile.");
  return { client, user };
});
