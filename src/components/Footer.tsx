"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Croissant } from "lucide-react";

export default function Footer() {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin");

  return (
    <footer className="mt-auto border-t border-amber-200/80 bg-[#3B2314] text-amber-100">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
        <div>
          <div className="flex items-center gap-2 text-lg font-bold text-white">
            <Croissant className="h-5 w-5 text-[#E5A96D]" />
            <span>Sweet Crumbs</span>
          </div>
          <p className="mt-2 text-sm text-amber-200/80">
            Artisanal pastries, slow-fermented sourdough, and specialty coffee
            baked fresh every morning.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[#E5A96D]">
            Hours &amp; Location
          </h3>
          <p className="mt-2 text-sm text-amber-200/80">
            142 Baker Street, Maplewood
          </p>
          <p className="mt-1 text-sm text-amber-200/80">
            Tue – Sun: 7:00 AM – 6:00 PM
          </p>
          <p className="mt-1 text-sm text-amber-200/80">Monday: Closed</p>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[#E5A96D]">
            Quick Links
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {isAdminRoute ? (
              <>
                <li>
                  <Link href="/admin" className="hover:text-white">
                    Overview
                  </Link>
                </li>
                <li>
                  <Link href="/admin/bookings" className="hover:text-white">
                    Manage Bookings
                  </Link>
                </li>
                <li>
                  <Link href="/admin/menu" className="hover:text-white">
                    Manage Menu
                  </Link>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link href="/menu" className="hover:text-white">
                    Our Menu
                  </Link>
                </li>
                <li>
                  <Link href="/book" className="hover:text-white">
                    Book a Table
                  </Link>
                </li>
                <li>
                  <Link href="/my-bookings" className="hover:text-white">
                    My Bookings
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-amber-900/60 py-4 text-center text-xs text-amber-200/60">
        © {new Date().getFullYear()} Sweet Crumbs Bakery. All rights reserved.
      </div>
    </footer>
  );
}
