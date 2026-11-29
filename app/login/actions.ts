"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import type { Result } from "@/components/action";
export async function login(_: Result, data: FormData): Promise<Result> {
  const email = z.email().safeParse(data.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  try {
    const origin = (await headers()).get("origin");
    if (!origin) throw new Error("Missing request origin.");
    const auth = (await db()).auth;
    const password = data.get("password");
    if (password) {
      const { error } = await auth.signInWithPassword({
        email: email.data,
        password: String(password),
      });
      if (error) throw error;
    } else {
      const { error } = await auth.signInWithOtp({
        email: email.data,
        options: { emailRedirectTo: `${origin}/auth/callback` },
      });
      if (error) throw error;
      return { notice: "Check your email for a sign-in link." };
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Sign-in failed." };
  }
  redirect("/");
}
export async function logout() {
  const { error } = await (await db()).auth.signOut();
  if (error) throw error;
  redirect("/login");
}
