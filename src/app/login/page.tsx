"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function getSafeRedirectPath(value: string | null): string {
  if (!value) return "/";
  // Reject control characters, backslashes, protocol-relative URLs, and external origins.
  if (
    /[\u0000-\u001F\u007F\\]/.test(value) ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\")
  ) {
    return "/";
  }
  try {
    const parsed = new URL(value, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return "/";
    }
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return "/";
  }
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return fallback;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loggedOutParam = searchParams.get("loggedOut") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissLoggedOut, setDismissLoggedOut] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setDismissLoggedOut(true);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both email and password.");
      return;
    }

    let redirected = false;
    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

      if (signInError) {
        throw new Error(signInError.message);
      }

      const redirectTo = getSafeRedirectPath(searchParams.get("redirect"));

      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .single();

        if (profile?.role === "admin") {
          router.replace("/admin");
        } else {
          router.replace(redirectTo === "/" ? "/my-bookings" : redirectTo);
        }
      } else {
        router.replace("/");
      }

      redirected = true;
      router.refresh();
    } catch (err: unknown) {
      setError(
        getErrorMessage(err, "Unable to sign in. Please check your credentials.")
      );
    } finally {
      if (!redirected) {
        setIsSubmitting(false);
      }
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-[#3B2314]">Welcome Back</h1>
        <p className="mt-1 text-sm text-[#6E4E37]">
          Sign in to book a table or manage your reservations.
        </p>

        {loggedOutParam && !dismissLoggedOut && !error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>You have been logged out.</span>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          aria-busy={isSubmitting}
          className="mt-6 space-y-4"
        >
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-[#3B2314]"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm focus:border-[#C87D32] focus:outline-none focus:ring-2 focus:ring-[#C87D32]/20 disabled:cursor-not-allowed disabled:bg-amber-50/60"
              required
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-[#3B2314]"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm focus:border-[#C87D32] focus:outline-none focus:ring-2 focus:ring-[#C87D32]/20 disabled:cursor-not-allowed disabled:bg-amber-50/60"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#C87D32] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#B06A24] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSubmitting ? "Signing in..." : "Login"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#6E4E37]">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-[#C87D32] hover:underline"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-[#C87D32]" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}