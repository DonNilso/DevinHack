"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { demoAccount, DEMO_ENTRY_COOKIE } from "@/lib/demo-account";
import type { Result } from "@/components/action";
const DESTINATIONS = new Set(["/", "/onboard", "/orders/new", "/orders"]);
export async function enterDemo(_: Result, data: FormData): Promise<Result> {
  const raw = data.get("next");
  const target = typeof raw === "string" && DESTINATIONS.has(raw) ? raw : "/";
  try {
    await demoAccount();
    (await cookies()).set(DEMO_ENTRY_COOKIE, "entered", {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 3600 * 8,
    });
  } catch {
    return {
      error:
        "The demo exporter could not be opened. Ask the workspace owner to check the Supabase keys and seeded Sundaram exporter.",
    };
  }
  redirect(target);
}
export async function logout() {
  (await cookies()).delete(DEMO_ENTRY_COOKIE);
  redirect("/login");
}
