"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function SignUpPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Email and password are required.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    let redirected = false;
    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
      });

      if (signUpError) {
        throw new Error(signUpError.message);
      }

      if (data.session) {
        redirected = true;
        router.replace("/my-bookings");
        router.refresh();
        return;
      }

      // Attempt immediate sign-in in case session wasn't attached automatically
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (signInError) {
        throw new Error(signInError.message);
      }

      redirected = true;
      router.replace("/my-bookings");
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Unable to create account. Please try again.";
      setError(message);
    } finally {
      if (!redirected) {
        setIsSubmitting(false);
      }
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-[#3B2314]">Create an Account</h1>
        <p className="mt-1 text-sm text-[#6E4E37]">
          Join Sweet Crumbs to reserve tables and track your bookings.
        </p>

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
              placeholder="At least 6 characters"
              className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm focus:border-[#C87D32] focus:outline-none focus:ring-2 focus:ring-[#C87D32]/20 disabled:cursor-not-allowed disabled:bg-amber-50/60"
              required
            />
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="block text-sm font-medium text-[#3B2314]"
            >
              Confirm Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isSubmitting}
              placeholder="Re-enter your password"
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
            {isSubmitting ? "Creating account..." : "Sign Up"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#6E4E37]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#C87D32] hover:underline"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}