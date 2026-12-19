"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Clock,
  Loader2,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Booking } from "@/types/database";

const STATUS_STYLES: Record<Booking["status"], string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  confirmed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  cancelled: "bg-red-100 text-red-800 border-red-200",
};

export default function MyBookingsPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadBookings() {
      setLoading(true);
      setError(null);
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (!user) {
          router.replace("/login?redirect=/my-bookings");
          return;
        }

        const { data, error: fetchError } = await supabase
          .from("bookings")
          .select("*")
          .eq("user_id", user.id)
          .order("booking_date", { ascending: true })
          .order("booking_time", { ascending: true });

        if (fetchError) {
          throw new Error(fetchError.message);
        }

        if (!active) return;
        setBookings((data as Booking[]) ?? []);
        setLoading(false);
      } catch (err: unknown) {
        if (!active) return;
        const message =
          err instanceof Error
            ? err.message
            : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message: unknown }).message)
            : "Failed to load your bookings. Please try again.";
        setError(message);
        setLoading(false);
      }
    }

    loadBookings();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#3B2314]">My Bookings</h1>
          <p className="mt-1 text-sm text-[#6E4E37]">
            View your upcoming and past table reservations.
          </p>
        </div>
        <Link
          href="/book"
          className="rounded-lg bg-[#C87D32] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#B06A24]"
        >
          + New Booking
        </Link>
      </div>

      {loading && (
        <div className="mt-16 flex flex-col items-center justify-center gap-3 text-[#6E4E37]">
          <Loader2 className="h-8 w-8 animate-spin text-[#C87D32]" />
          <p className="text-sm">Loading your reservations...</p>
        </div>
      )}

      {!loading && error && (
        <div className="mt-8 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && bookings.length === 0 && (
        <div className="mt-12 rounded-2xl border border-amber-200/80 bg-white p-8 text-center shadow-sm">
          <p className="text-[#6E4E37]">
            You don&apos;t have any table bookings yet.
          </p>
          <Link
            href="/book"
            className="mt-4 inline-block rounded-lg bg-[#C87D32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B06A24]"
          >
            Book Your First Table
          </Link>
        </div>
      )}

      {!loading && !error && bookings.length > 0 && (
        <div className="mt-8 space-y-4">
          {bookings.map((booking) => (
            <div
              key={booking.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-[#3B2314]">
                    {booking.name}
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      STATUS_STYLES[booking.status]
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>
                <div className="flex flex-wrap gap-4 text-sm text-[#6E4E37]">
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4 text-[#C87D32]" />
                    {new Date(`${booking.booking_date}T00:00:00`).toLocaleDateString()}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-[#C87D32]" />
                    {booking.booking_time.slice(0, 5)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-[#C87D32]" />
                    {booking.guests}{" "}
                    {booking.guests === 1 ? "guest" : "guests"}
                  </span>
                </div>
                <p className="text-xs text-[#8C6A52]">
                  {booking.email} • {booking.phone}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
