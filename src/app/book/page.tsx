"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function getTodayLocalISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createIdempotencyKey(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

export default function BookTablePage() {
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [today, setToday] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("10:00");
  const [guests, setGuests] = useState(2);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const submitLockRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        // Compute the date on the client after mount so static prerendering
        // never bakes a stale build-time date into the form.
        const currentToday = getTodayLocalISO();
        if (!active) return;
        setToday(currentToday);
        setBookingDate((prev) => (prev === "" ? currentToday : prev));

        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (!user) {
          router.replace("/login?redirect=/book");
          return;
        }

        setUserId(user.id);
        if (user.email) {
          setEmail(user.email);
        }
        setCheckingAuth(false);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to verify your account. Please try again."
        );
        setCheckingAuth(false);
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [router]);

  function validateForm(): string | null {
    if (name.trim().length < 2) {
      return "Please enter your full name (at least 2 characters).";
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      return "Please enter a valid email address.";
    }
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7) {
      return "Please enter a valid phone number (at least 7 digits).";
    }
    const currentToday = getTodayLocalISO();
    if (!bookingDate || bookingDate < currentToday) {
      return "Booking date cannot be in the past.";
    }
    const [year, month, day] = bookingDate.split("-").map(Number);
    const weekday = new Date(year, month - 1, day).getDay();
    if (weekday === 1) {
      return "We are closed on Mondays. Please choose another day.";
    }
    if (!bookingTime) {
      return "Please select a booking time.";
    }
    if (bookingTime < "07:00" || bookingTime > "17:30") {
      return "Please choose a time between 7:00 AM and 5:30 PM.";
    }
    if (!Number.isInteger(guests) || guests < 1 || guests > 20) {
      return "Number of guests must be a whole number between 1 and 20.";
    }
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitLockRef.current || submitting || !userId) return;

    setError(null);
    setSuccess(null);

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);

    try {
      const supabase = createClient();
      // Reuse the same key across retries of this submission; only generate a
      // fresh key once a booking succeeds (or after an explicit form reset).
      const idempotencyKey =
        idempotencyKeyRef.current ?? createIdempotencyKey();
      idempotencyKeyRef.current = idempotencyKey;

      const { error: insertError } = await supabase.from("bookings").insert({
        user_id: userId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        booking_date: bookingDate,
        booking_time: bookingTime,
        guests,
        status: "pending",
        idempotency_key: idempotencyKey,
      });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error(
            "A booking for this date and time already exists or was already submitted."
          );
        }
        throw new Error(insertError.message || "Could not submit your booking.");
      }

      setSuccess(
        "Your table reservation request has been submitted! You can view its status in My Bookings."
      );
      setShowConfirmation(true);
      // Generate a fresh idempotency key for any subsequent booking
      idempotencyKeyRef.current = null;
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Could not submit your booking. Please try again.";
      setError(message);
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  }

  // Close confirmation and navigate to my-bookings
  function navigateToMyBookings() {
    setShowConfirmation(false);
    router.push("/my-bookings");
    router.refresh();
  }

  // Reset form and allow new booking
  function resetForm() {
    setShowConfirmation(false);
    setName("");
    setPhone("");
    setBookingDate(getTodayLocalISO());
    setBookingTime("10:00");
    setGuests(2);
    setError(null);
    setSuccess(null);
    idempotencyKeyRef.current = null;
  }

  // If checkingAuth, show spinner
  if (checkingAuth) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-[#6E4E37]">
        <Loader2 className="h-8 w-8 animate-spin text-[#C87D32]" />
        <p className="mt-3 text-sm">Checking your account...</p>
      </div>
    );
  }

  // If there's a success confirmation shown
  if (showConfirmation) {
    // Read the booking data from the most recent successful submission
    // We'll extract it from the form state or from error/success context
    // For now, use the last form values
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3 mb-4">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <span className="text-2xl font-bold text-[#3B2314]">
              Reservation Confirmed
            </span>
          </div>

          <p className="text-[#6E4E37] mb-6">
            Your reservation has been submitted successfully. Our team will confirm
            it shortly.
          </p>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <p className="text-sm font-medium text-[#6E4E37]">Date</p>
              <p className="font-semibold text-[#2E1B10]">
                {new Date(bookingDate).toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-[#6E4E37]">Time</p>
              <p className="font-semibold text-[#2E1B10]">
                {bookingTime} AM
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <p className="text-sm font-medium text-[#6E4E37]">Guests</p>
              <p className="font-semibold text-[#2E1B10]">
                {guests}{" "}
                {guests === 1 ? "guest" : "guests"}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-[#6E4E37]">Status</p>
              <p className="font-semibold text-amber-800">
                Pending confirmation
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <button
              onClick={navigateToMyBookings}
              className="w-full rounded-lg bg-[#C87D32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B06A24] transition"
            >
              My Bookings
            </button>
            <button
              onClick={resetForm}
              className="w-full rounded-lg border border-amber-200 px-4 py-2.5 text-sm font-medium text-[#5C3D28] hover:bg-amber-50 transition"
            >
              Book Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-[#3B2314] sm:text-3xl">
          Book a Table
        </h1>
        <p className="mt-1 text-sm text-[#6E4E37]">
          Reserve a cozy spot at Sweet Crumbs. Reservations are confirmed by our
          team shortly after submission.
        </p>

        {error && (
          <div className="mt-5 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && !showConfirmation && (
          <div className="mt-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {showConfirmation ? null : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-[#3B2314]"
              >
                Full Name
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm focus:border-[#C87D32] focus:outline-none focus:ring-2 focus:ring-[#C87D32]/20"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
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
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm focus:border-[#C87D32] focus:outline-none focus:ring-2 focus:ring-[#C87D32]/20"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="block text-sm font-medium text-[#3B2314]"
                >
                  Phone Number
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(555) 123-4567"
                  className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm focus:border-[#C87D32] focus:outline-none focus:ring-2 focus:ring-[#C87D32]/20"
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="bookingDate"
                  className="block text-sm font-medium text-[#3B2314]"
                >
                  Date
                </label>
                <input
                  id="bookingDate"
                  type="date"
                  min={today || undefined}
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm focus:border-[#C87D32] focus:outline-none focus:ring-2 focus:ring-[#C87D32]/20"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="bookingTime"
                  className="block text-sm font-medium text-[#3B2314]"
                >
                  Time
                </label>
                <input
                  id="bookingTime"
                  type="time"
                  min="07:00"
                  max="17:30"
                  value={bookingTime}
                  onChange={(e) => setBookingTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm focus:border-[#C87D32] focus:outline-none focus:ring-2 focus:ring-[#C87D32]/20"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="guests"
                  className="block text-sm font-medium text-[#3B2314]"
                >
                  Guests
                </label>
                <input
                  id="guests"
                  type="number"
                  min={1}
                  max={20}
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm focus:border-[#C87D32] focus:outline-none focus:ring-2 focus:ring-[#C87D32]/20"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#C87D32] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#B06A24] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Submitting reservation..." : "Confirm Reservation"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}