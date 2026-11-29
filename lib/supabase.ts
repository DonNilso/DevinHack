import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "./config";

function client(key: string) {
  return createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env(key), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export const admin = () => client("SUPABASE_SERVICE_ROLE_KEY");
export const publicClient = () => client("NEXT_PUBLIC_SUPABASE_ANON_KEY");
