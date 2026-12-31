"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { env } from "@/lib/env";

export interface AuthActionState {
  error: string | null;
  /** Set when sign-up succeeded but requires email confirmation before a session exists. */
  checkEmail?: boolean;
}

/**
 * Origin used in email confirmation links. Prefers the fixed NEXT_PUBLIC_SITE_URL
 * so a spoofed Host/Origin header can't steer the link; falls back to the
 * request's own origin only while that variable is unset. Supabase's Redirect
 * URLs allow-list (dashboard: Authentication > URL Configuration) is the
 * second guard and must contain exact URLs, no wildcards.
 */
async function currentOrigin() {
  if (env.NEXT_PUBLIC_SITE_URL) return env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const headersList = await headers();
  return headersList.get("origin") ?? `https://${headersList.get("host")}`;
}

const GENERIC_SIGN_IN_ERROR = "Incorrect email or password.";
const RATE_LIMITED_ERROR = "Too many attempts. Please wait a few minutes and try again.";

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(256),
});

// Length is enforced on sign-up only, so an older, shorter password can still sign in.
const signUpSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(12, "Use at least 12 characters.").max(256),
});

export async function signInWithPassword(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: GENERIC_SIGN_IN_ERROR };
  const { email, password } = parsed.data;

  const ip = clientIp(await headers());
  const [perIp, perAccount] = await Promise.all([
    checkRateLimit(`signin:ip:${ip}`, 30, 15 * 60),
    checkRateLimit(`signin:acct:${email}`, 10, 15 * 60),
  ]);
  if (!perIp.allowed || !perAccount.allowed) return { error: RATE_LIMITED_ERROR };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Same message for every failure, so it can't be used to learn which emails exist.
    return { error: GENERIC_SIGN_IN_ERROR };
  }

  redirect("/dashboard");
}

export async function signUpWithPassword(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signUpSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid email and password." };
  const { email, password } = parsed.data;

  const ip = clientIp(await headers());
  const limit = await checkRateLimit(`signup:ip:${ip}`, 5, 60 * 60);
  if (!limit.allowed) return { error: RATE_LIMITED_ERROR };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await currentOrigin()}/auth/callback` },
  });

  if (error) {
    // Don't echo Supabase's wording (it can reveal whether an email is registered).
    return { error: "Couldn't create the account. Check your details and try again." };
  }

  // With email confirmation enabled (Supabase's default), signUp() returns
  // no session — there's nothing to redirect into yet. Only auto-confirmed
  // signups (confirmation disabled in the dashboard) get a session here.
  if (!data.session) {
    return { error: null, checkEmail: true };
  }

  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
