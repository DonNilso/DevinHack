import "server-only";
import { cache } from "react";
import { admin, publicClient } from "./supabase";

export const DEMO_ENTRY_COOKIE = "tradepassport-demo";
const email = "sundaram@demo.tradepassport.dev";

async function openAccount() {
  const service = admin();
  // generateLink can create a missing user. Resolve the existing seed first.
  const { data: exporter, error: seedError } = await service
    .from("exporters")
    .select("owner_id")
    .eq("iec_code", "AAKCS4821R")
    .single();
  if (seedError || !exporter?.owner_id)
    throw new Error("The seeded Sundaram exporter is unavailable.");
  const { data: existing, error: userError } =
    await service.auth.admin.getUserById(exporter.owner_id);
  if (
    userError ||
    existing.user?.email !== email ||
    !existing.user.email_confirmed_at
  )
    throw new Error("The seeded Sundaram account is unavailable.");
  const { data: link, error: linkError } =
    await service.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
  if (
    linkError ||
    link.user?.id !== existing.user.id ||
    link.properties?.verification_type !== "magiclink" ||
    !link.properties.hashed_token
  )
    throw new Error("Could not start a session for the demo exporter.");
  const client = publicClient();
  const { data, error } = await client.auth.verifyOtp({
    type: "email",
    token_hash: link.properties.hashed_token,
  });
  if (
    error ||
    !data.session?.expires_at ||
    data.user?.email !== email ||
    data.user.id !== existing.user.id
  )
    throw new Error(
      "The demo account is unavailable. Check its Supabase configuration.",
    );
  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();
  if (profileError || profile?.role !== "exporter")
    throw new Error("Demo access requires the seeded exporter profile.");
  return {
    client,
    user: data.user,
    expiresAt: data.session.expires_at * 1000,
  };
}

// Visitors share this exporter, not its Supabase access or refresh tokens.
let cached: Awaited<ReturnType<typeof openAccount>> | undefined;
let pending: ReturnType<typeof openAccount> | undefined;
export function resetDemoAccountCache() {
  cached = undefined;
  pending = undefined;
}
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
  return { client, user };
});
