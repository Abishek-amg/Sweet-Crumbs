"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Loader2,
  UtensilsCrossed,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AdminOverviewPage() {
  const router = useRouter();
  const [checkingRole, setCheckingRole] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [totalBookings, setTotalBookings] = useState(0);
  const [pendingBookings, setPendingBookings] = useState(0);
  const [confirmedBookings, setConfirmedBookings] = useState(0);
  const [totalMenuItems, setTotalMenuItems] = useState(0);

  useEffect(() => {
    async function init() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.replace("/login?redirect=/admin");
          return;
        }

        const [profileRes, bookingsRes, menuRes] = await Promise.all([
          supabase.from("profiles").select("role").eq("id", user.id).single(),
          supabase.from("bookings").select("status"),
          supabase.from("menu_items").select("id"),
        ]);

        if (profileRes.data?.role !== "admin") {
          router.replace("/");
          return;
        }

        setCheckingRole(false);

        if (bookingsRes.error) throw new Error(bookingsRes.error.message);
        if (menuRes.error) throw new Error(menuRes.error.message);

        const bookingRows = (bookingsRes.data ?? []) as Array<{ status: string }>;
        setTotalBookings(bookingRows.length);
        setPendingBookings(
          bookingRows.filter((b) => b.status === "pending").length
        );
        setConfirmedBookings(
          bookingRows.filter((b) => b.status === "confirmed").length
        );
        setTotalMenuItems((menuRes.data ?? []).length);
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : "Failed to load admin overview."
        );
      } finally {
        setCheckingRole(false);
        setLoadingStats(false);
      }
    }

    void init();
  }, [router]);

  if (checkingRole) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-[#6E4E37]">
        <Loader2 className="h-8 w-8 animate-spin text-[#C87D32]" />
        <p className="mt-3 text-sm">Verifying admin access...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-[#3B2314]">Admin Overview</h1>
      <p className="mt-1 text-sm text-[#6E4E37]">
        Manage customer table reservations and bakery menu items.
      </p>

      {error && (
        <div className="mt-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <Link
          href="/admin/bookings"
          className="group flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm transition hover:border-[#C87D32] hover:shadow-md"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-[#C87D32]">
                <CalendarDays className="h-5 w-5" />
              </span>
              <ArrowRight className="h-5 w-5 text-[#8C6A52] transition group-hover:translate-x-1 group-hover:text-[#C87D32]" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-[#3B2314]">Bookings</h2>
            <p className="mt-1 text-sm text-[#6E4E37]">
              View all reservations (including past bookings), confirm, cancel,
              or delete.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3 border-t border-amber-100 pt-4 text-xs font-medium">
            {loadingStats ? (
              <span className="text-[#8C6A52]">Loading stats...</span>
            ) : (
              <>
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[#3B2314]">
                  Total: {totalBookings}
                </span>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">
                  Pending: {pendingBookings}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">
                  Confirmed: {confirmedBookings}
                </span>
              </>
            )}
          </div>
        </Link>

        <Link
          href="/admin/menu"
          className="group flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm transition hover:border-[#C87D32] hover:shadow-md"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-[#C87D32]">
                <UtensilsCrossed className="h-5 w-5" />
              </span>
              <ArrowRight className="h-5 w-5 text-[#8C6A52] transition group-hover:translate-x-1 group-hover:text-[#C87D32]" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-[#3B2314]">Menu</h2>
            <p className="mt-1 text-sm text-[#6E4E37]">
              Add new pastries, breads, cakes, and drinks, or edit and delete
              existing items.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3 border-t border-amber-100 pt-4 text-xs font-medium">
            {loadingStats ? (
              <span className="text-[#8C6A52]">Loading stats...</span>
            ) : (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[#3B2314]">
                Total Items: {totalMenuItems}
              </span>
            )}
          </div>
        </Link>
      </div>
    </div>
  );
}
