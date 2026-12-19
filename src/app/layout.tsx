import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Sweet Crumbs | Artisanal Bakery & Café",
  description:
    "Freshly baked pastries, sourdough breads, custom cakes, and cozy table reservations at Sweet Crumbs Bakery.",
};

async function getInitialAuth(): Promise<{
  email: string | null;
  role: UserRole | null;
}> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { email: null, role: null };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    return {
      email: user.email ?? null,
      role: (profile?.role as UserRole) ?? "customer",
    };
  } catch {
    return { email: null, role: null };
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialAuth = await getInitialAuth();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-[#FDF8F3] text-[#2E1B10]">
        <Navbar
          key={`${initialAuth.email ?? "anon"}:${initialAuth.role ?? "none"}`}
          initialEmail={initialAuth.email}
          initialRole={initialAuth.role}
        />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
