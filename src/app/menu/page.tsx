"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { MenuCategory, MenuItem } from "@/types/database";

const CATEGORIES: ("All" | MenuCategory)[] = [
  "All",
  "Pastries",
  "Breads",
  "Cakes",
  "Drinks",
];

// Reliable free-for-commercial-use placeholder images
const PLACEHOLDER_IMAGES = {
  Pastries: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600&auto=format&fit=crop",
  Breads: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop",
  Cakes: "https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=600&auto=format&fit=crop",
  Drinks: "https://images.unsplash.com/photo-1541167760496-1628856ab772?w=600&auto=format&fit=crop",
};

export default function MenuPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<"All" | MenuCategory>(
    "All"
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    async function fetchMenu() {
      setLoading(true);
      setError(null);
      try {
        const supabase = createClient();
        const { data, error: fetchError } = await supabase
          .from("menu_items")
          .select("id, name, description, price, category, image_url")
          .eq("available", true)
          .order("category", { ascending: true })
          .order("name", { ascending: true });

        if (fetchError) {
          throw new Error(fetchError.message);
        }
        setItems((data as MenuItem[]) ?? []);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message: unknown }).message)
            : "Failed to load the menu. Please try again.";
        setError(message);
      } finally {
        setLoading(false);
      }
    }

    fetchMenu();
  }, []);

  const filteredItems =
    selectedCategory === "All"
      ? items
      : items.filter((item) => item.category === selectedCategory);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-[#3B2314] sm:text-4xl">
          Our Daily Menu
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-[#6E4E37]">
          Baked fresh every morning. Filter by category to explore our pastries,
          breads, cakes, and drinks.
        </p>
      </div>

      {/* Category Filter */}
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {CATEGORIES.map((category) => (
          <button
            key={category}
            onClick={() => setSelectedCategory(category)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              selectedCategory === category
                ? "bg-[#C87D32] text-white shadow-sm"
                : "border border-amber-200 bg-white text-[#5C3D28] hover:bg-amber-50"
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Loading State */}
      {loading && (
        <div className="mt-16 flex flex-col items-center justify-center gap-3 text-[#6E4E37]">
          <Loader2 className="h-8 w-8 animate-spin text-[#C87D32]" />
          <p className="text-sm">Loading fresh menu items...</p>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="mx-auto mt-10 flex max-w-md items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredItems.length === 0 && (
        <div className="mt-16 text-center text-[#6E4E37]">
          <p>No items found in this category.</p>
        </div>
      )}

      {/* Menu Grid */}
      {!loading && !error && filteredItems.length > 0 && (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-sm transition hover:shadow-md"
            >
              <div className="relative h-48 w-full">
                {item.image_url ? (
                  <Image
                    src={
                      failedImages[item.id]
                        ? PLACEHOLDER_IMAGES[
                            item.category as keyof typeof PLACEHOLDER_IMAGES
                          ] || PLACEHOLDER_IMAGES.Cakes
                        : item.image_url
                    }
                    alt={item.name}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="rounded-t-2xl object-cover"
                    onError={() => {
                      if (!failedImages[item.id]) {
                        setFailedImages((prev) => ({
                          ...prev,
                          [item.id]: true,
                        }));
                      }
                    }}
                  />
                ) : (
                      <div
                        className="flex items-center justify-center h-full w-full bg-amber-100 text-sm text-[#8C6A52] rounded-t-2xl"
                      >
                        No Image
                      </div>
                    )}
              </div>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold text-[#3B2314]">
                    {item.name}
                  </h2>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-sm font-bold text-[#C87D32]">
                    ${Number(item.price).toFixed(2)}
                  </span>
                </div>
                <span className="mt-1 text-xs font-medium uppercase tracking-wider text-[#8C6A52]">
                  {item.category}
                </span>
                <p className="mt-2 flex-1 text-sm text-[#6E4E37]">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}