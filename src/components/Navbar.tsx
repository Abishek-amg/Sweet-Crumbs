"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Croissant, Menu, X, LogOut, User, Loader2 } from "lucide-react";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { UserRole } from "@/types/database";

interface NavbarProps {
  initialEmail?: string | null;
  initialRole?: UserRole | null;
}

export default function Navbar({
  initialEmail = null,
  initialRole = null,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(initialEmail);
  const [role, setRole] = useState<UserRole | null>(initialRole);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    async function syncRoleForUser(
      supabase: ReturnType<typeof createClient>,
      userId: string,
      email: string | null
    ) {
      setUserEmail(email);
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .single();
        if (!active) return;
        setRole((profile?.role as UserRole) ?? "customer");
      } catch {
        if (!active) return;
        setRole("customer");
      }
    }

    try {
      const supabase = createClient();

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(
        (event: AuthChangeEvent, session: Session | null) => {
        if (!active) return;
        // Initial state already came from Server Component RootLayout
        if (event === "INITIAL_SESSION") return;

        if (!session?.user) {
          setUserEmail(null);
          setRole(null);
          return;
        }

        const user = session.user;
        setTimeout(() => {
          if (active) {
            void syncRoleForUser(supabase, user.id, user.email ?? null);
          }
        }, 0);
      });

      unsubscribe = () => subscription.unsubscribe();
    } catch {
      // Env vars missing or client unavailable
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      setMobileOpen(false);
      router.replace("/");
      router.refresh();
    }
  }

  const isAdmin = role === "admin";

  const navLinks = isAdmin
    ? [
        { href: "/admin", label: "Overview" },
        { href: "/admin/bookings", label: "Bookings" },
        { href: "/admin/menu", label: "Menu" },
      ]
    : [
        { href: "/", label: "Home" },
        { href: "/menu", label: "Menu" },
        { href: "/book", label: "Book a Table" },
        ...(userEmail ? [{ href: "/my-bookings", label: "My Bookings" }] : []),
      ];

  return (
    <header className="sticky top-0 z-40 border-b border-amber-200/80 bg-[#FDF8F3]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link
          href={isAdmin ? "/admin" : "/"}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2 text-xl font-bold tracking-tight text-[#3B2314]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C87D32] text-white">
            <Croissant className="h-5 w-5" />
          </span>
          <span>Sweet Crumbs</span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium transition-colors ${
                  active
                    ? "text-[#C87D32] underline decoration-2 underline-offset-4"
                    : "text-[#5C3D28] hover:text-[#C87D32]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Auth */}
        <div className="hidden items-center gap-3 md:flex">
          {userEmail ? (
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-[#5C3D28]">
                <User className="h-3.5 w-3.5" />
                {userEmail}
                {isAdmin && (
                  <span className="ml-1 rounded bg-[#C87D32] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                    Admin
                  </span>
                )}
              </span>
              <button
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-busy={isLoggingOut}
                className="flex items-center gap-1.5 rounded-lg border border-amber-300 px-3 py-1.5 text-sm font-medium text-[#5C3D28] transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoggingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                {isLoggingOut ? "Logging out..." : "Logout"}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#5C3D28] transition hover:bg-amber-100"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-[#C87D32] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#B06A24]"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle menu"
          className="rounded-lg p-2 text-[#3B2314] hover:bg-amber-100 md:hidden"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-amber-200 bg-[#FDF8F3] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-3">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  pathname === link.href
                    ? "bg-amber-100 text-[#C87D32]"
                    : "text-[#5C3D28] hover:bg-amber-50"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="mt-4 border-t border-amber-200 pt-4">
            {userEmail ? (
              <div className="flex flex-col gap-2">
                <span className="text-xs text-[#6E4E37]">
                  Signed in as <strong>{userEmail}</strong> ({role})
                </span>
                <button
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  aria-busy={isLoggingOut}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-300 px-3 py-2 text-sm font-medium text-[#5C3D28] hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoggingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="h-4 w-4" />
                  )}
                  {isLoggingOut ? "Logging out..." : "Logout"}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full rounded-lg border border-amber-300 px-3 py-2 text-center text-sm font-medium text-[#5C3D28]"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="w-full rounded-lg bg-[#C87D32] px-3 py-2 text-center text-sm font-medium text-white"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
