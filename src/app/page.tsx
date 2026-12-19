import Link from "next/link";
import { CalendarDays, Coffee, Sparkles, UtensilsCrossed } from "lucide-react";

export default function HomePage() {
  return (
    <div>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-[#3B2314] text-white">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-35"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1600&auto=format&fit=crop')",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#F3C58D]">
            <Sparkles className="h-3.5 w-3.5" />
            Freshly Baked Every Morning
          </span>
          <h1 className="mt-4 max-w-2xl text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            Warm Pastries, Slow Sourdough &amp; Cozy Tables
          </h1>
          <p className="mt-4 max-w-xl text-base text-amber-100/90 sm:text-lg">
            Welcome to <strong>Sweet Crumbs</strong> — your neighborhood bakery
            and café. Drop by for flaky butter croissants, artisanal loaves, and
            handcrafted espresso, or reserve a table for brunch.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/book"
              className="inline-flex items-center gap-2 rounded-xl bg-[#C87D32] px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-[#B06A24]"
            >
              <CalendarDays className="h-4 w-4" />
              Book a Table
            </Link>
            <Link
              href="/menu"
              className="inline-flex items-center gap-2 rounded-xl border border-amber-200/40 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              <UtensilsCrossed className="h-4 w-4" />
              Explore Menu
            </Link>
          </div>
        </div>
      </section>

      {/* Intro & Highlights */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-[#3B2314]">
            Crafted with Patience &amp; Real Ingredients
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-[#6E4E37]">
            Every loaf and pastry at Sweet Crumbs is made from scratch using
            organic stone-ground flour, cultured butter, and seasonal fruit.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-3">
          <div className="rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-[#C87D32]">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-[#3B2314]">
              Morning Viennoiserie
            </h3>
            <p className="mt-2 text-sm text-[#6E4E37]">
              Three-day laminated croissants, pain au chocolat, and cinnamon
              brioche rolls straight out of the deck oven at 7:00 AM.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-[#C87D32]">
              <Coffee className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-[#3B2314]">
              Specialty Coffee &amp; Tea
            </h3>
            <p className="mt-2 text-sm text-[#6E4E37]">
              Single-origin espresso, creamy oat lattes, and ceremonial Uji
              matcha brewed to pair with your favorite slice of cake.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-[#C87D32]">
              <CalendarDays className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-[#3B2314]">
              Easy Table Reservations
            </h3>
            <p className="mt-2 text-sm text-[#6E4E37]">
              Planning a weekend brunch or afternoon tea? Sign in and reserve
              your table in seconds, and track your booking status anytime.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
