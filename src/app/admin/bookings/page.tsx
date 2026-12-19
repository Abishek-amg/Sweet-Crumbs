"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  Trash2,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Booking, BookingStatus } from "@/types/database";

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return fallback;
}

export default function AdminBookingsPage() {
  const router = useRouter();
  const [checkingRole, setCheckingRole] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | BookingStatus>(
    "all"
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.replace("/login?redirect=/admin/bookings");
          return;
        }

        const [profileRes, bookingsRes] = await Promise.all([
          supabase.from("profiles").select("role").eq("id", user.id).single(),
          supabase
            .from("bookings")
            .select(
              "id, user_id, name, email, phone, booking_date, booking_time, guests, status, created_at"
            )
            .order("booking_date", { ascending: false })
            .order("booking_time", { ascending: false }),
        ]);

        if (profileRes.data?.role !== "admin") {
          router.replace("/");
          return;
        }

        setCheckingRole(false);

        if (bookingsRes.error) throw new Error(bookingsRes.error.message);
        setBookings((bookingsRes.data as Booking[]) ?? []);
      } catch (err: unknown) {
        setError(getErrorMessage(err, "Failed to load bookings."));
      } finally {
        setCheckingRole(false);
        setLoading(false);
      }
    }

    void init();
  }, [router]);

  async function handleUpdateStatus(id: string, status: BookingStatus) {
    setError(null);
    setBusyId(id);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("bookings")
        .update({ status })
        .eq("id", id);

      if (updateError) throw new Error(updateError.message);
      setBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status } : b))
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err, `Failed to mark booking as ${status}.`));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteBooking(id: string) {
    if (!window.confirm("Are you sure you want to delete this booking?")) {
      return;
    }
    setError(null);
    setBusyId(id);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from("bookings")
        .delete()
        .eq("id", id);

      if (deleteError) throw new Error(deleteError.message);
      setBookings((prev) => prev.filter((b) => b.id !== id));
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to delete booking."));
    } finally {
      setBusyId(null);
    }
  }

  if (checkingRole) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-[#6E4E37]">
        <Loader2 className="h-8 w-8 animate-spin text-[#C87D32]" />
        <p className="mt-3 text-sm">Verifying admin access...</p>
      </div>
    );
  }

  const filteredBookings =
    statusFilter === "all"
      ? bookings
      : bookings.filter((b) => b.status === statusFilter);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C6A52] hover:text-[#C87D32]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Overview
          </Link>
          <h1 className="mt-1 text-3xl font-bold text-[#3B2314]">
            All Bookings
          </h1>
          <p className="mt-1 text-sm text-[#6E4E37]">
            Confirm, cancel, or delete customer table reservations (including
            past dates).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(["all", "pending", "confirmed", "cancelled"] as const).map(
            (tab) => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  statusFilter === tab
                    ? "bg-[#C87D32] text-white"
                    : "border border-amber-200 bg-white text-[#5C3D28] hover:bg-amber-50"
                }`}
              >
                {tab}
              </button>
            )
          )}
        </div>
      </div>

      {error && (
        <div className="mt-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-16 flex flex-col items-center justify-center gap-3 text-[#6E4E37]">
          <Loader2 className="h-8 w-8 animate-spin text-[#C87D32]" />
          <p className="text-sm">Loading all bookings...</p>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-amber-200/80 bg-white p-8 text-center text-sm text-[#6E4E37] shadow-sm">
          No bookings found.
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="mt-6 space-y-4 md:hidden">
            {filteredBookings.map((booking) => {
              const isBusy = busyId === booking.id;
              return (
                <div
                  key={booking.id}
                  className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-semibold text-[#3B2314]">
                        {booking.name}
                      </h2>
                      <p className="break-all text-xs text-[#6E4E37]">
                        {booking.email}
                      </p>
                      <p className="text-xs text-[#8C6A52]">{booking.phone}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        booking.status === "confirmed"
                          ? "bg-emerald-100 text-emerald-800"
                          : booking.status === "cancelled"
                          ? "bg-red-100 text-red-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#3B2314]">
                    <span>
                      {new Date(
                        `${booking.booking_date}T00:00:00`
                      ).toLocaleDateString()}{" "}
                      at {booking.booking_time.slice(0, 5)}
                    </span>
                    <span>•</span>
                    <span>
                      {booking.guests}{" "}
                      {booking.guests === 1 ? "guest" : "guests"}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-amber-100 pt-3">
                    {booking.status !== "confirmed" && (
                      <button
                        disabled={isBusy}
                        onClick={() =>
                          handleUpdateStatus(booking.id, "confirmed")
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Confirm
                      </button>
                    )}
                    {booking.status !== "cancelled" && (
                      <button
                        disabled={isBusy}
                        onClick={() =>
                          handleUpdateStatus(booking.id, "cancelled")
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    )}
                    <button
                      disabled={isBusy}
                      onClick={() => handleDeleteBooking(booking.id)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="mt-8 hidden overflow-x-auto rounded-2xl border border-amber-200/80 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-amber-200 bg-amber-50/70 text-xs uppercase text-[#5C3D28]">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Guests</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100">
                {filteredBookings.map((booking) => {
                  const isBusy = busyId === booking.id;
                  return (
                    <tr key={booking.id} className="hover:bg-amber-50/30">
                      <td className="px-4 py-3 font-medium text-[#3B2314]">
                        {booking.name}
                      </td>
                      <td className="px-4 py-3 text-[#6E4E37]">
                        <div>{booking.email}</div>
                        <div className="text-xs">{booking.phone}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#3B2314]">
                        {new Date(
                          `${booking.booking_date}T00:00:00`
                        ).toLocaleDateString()}{" "}
                        at {booking.booking_time.slice(0, 5)}
                      </td>
                      <td className="px-4 py-3">{booking.guests}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            booking.status === "confirmed"
                              ? "bg-emerald-100 text-emerald-800"
                              : booking.status === "cancelled"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {booking.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {booking.status !== "confirmed" && (
                            <button
                              disabled={isBusy}
                              onClick={() =>
                                handleUpdateStatus(booking.id, "confirmed")
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Confirm
                            </button>
                          )}
                          {booking.status !== "cancelled" && (
                            <button
                              disabled={isBusy}
                              onClick={() =>
                                handleUpdateStatus(booking.id, "cancelled")
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          )}
                          <button
                            disabled={isBusy}
                            onClick={() => handleDeleteBooking(booking.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
