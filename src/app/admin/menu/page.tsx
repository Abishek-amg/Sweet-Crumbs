"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Edit2,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { MenuCategory, MenuItem } from "@/types/database";

const CATEGORIES: MenuCategory[] = ["Pastries", "Breads", "Cakes", "Drinks"];

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return fallback;
}

function normalizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    // Extract direct image URL if user pasted a Google Images imgres link
    if (
      parsed.hostname.includes("google.") &&
      parsed.pathname === "/imgres"
    ) {
      const direct = parsed.searchParams.get("imgurl");
      if (direct) return direct;
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

export default function AdminMenuPage() {
  const router = useRouter();
  const [checkingRole, setCheckingRole] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

  const [showMenuForm, setShowMenuForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemCategory, setItemCategory] = useState<MenuCategory>("Pastries");
  const [itemImageUrl, setItemImageUrl] = useState("");
  const [itemAvailable, setItemAvailable] = useState(true);
  const [savingMenu, setSavingMenu] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.replace("/login?redirect=/admin/menu");
          return;
        }

        const [profileRes, menuRes] = await Promise.all([
          supabase.from("profiles").select("role").eq("id", user.id).single(),
          supabase
            .from("menu_items")
            .select(
              "id, name, description, price, category, image_url, available, created_at"
            )
            .order("category", { ascending: true })
            .order("name", { ascending: true }),
        ]);

        if (profileRes.data?.role !== "admin") {
          router.replace("/");
          return;
        }

        setCheckingRole(false);

        if (menuRes.error) throw new Error(menuRes.error.message);
        setMenuItems((menuRes.data as MenuItem[]) ?? []);
      } catch (err: unknown) {
        setError(getErrorMessage(err, "Failed to load menu items."));
      } finally {
        setCheckingRole(false);
        setLoading(false);
      }
    }

    void init();
  }, [router]);

  function resetMenuForm() {
    setEditingId(null);
    setItemName("");
    setItemDescription("");
    setItemPrice("");
    setItemCategory("Pastries");
    setItemImageUrl("");
    setItemAvailable(true);
    setShowMenuForm(false);
  }

  function startAddMenuItem() {
    resetMenuForm();
    setShowMenuForm(true);
  }

  function startEditMenuItem(item: MenuItem) {
    setEditingId(item.id);
    setItemName(item.name);
    setItemDescription(item.description);
    setItemPrice(String(item.price));
    setItemCategory(item.category);
    setItemImageUrl(item.image_url);
    setItemAvailable(item.available);
    setShowMenuForm(true);
  }

  async function handleSaveMenuItem(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const numericPrice = Number(itemPrice);
    if (itemName.trim().length < 2) {
      setError("Item name must be at least 2 characters.");
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      setError("Price must be greater than 0.");
      return;
    }

    const normalizedUrl = normalizeImageUrl(itemImageUrl);
    if (normalizedUrl && !/^https?:\/\//i.test(normalizedUrl)) {
      setError("Image URL must start with http:// or https://.");
      return;
    }

    setSavingMenu(true);
    try {
      const supabase = createClient();
      const payload = {
        name: itemName.trim(),
        description: itemDescription.trim(),
        price: numericPrice,
        category: itemCategory,
        image_url: normalizedUrl,
        available: itemAvailable,
      };

      if (editingId) {
        const { data, error: updateError } = await supabase
          .from("menu_items")
          .update(payload)
          .eq("id", editingId)
          .select()
          .single();

        if (updateError) throw new Error(updateError.message);
        setMenuItems((prev) =>
          prev.map((m) => (m.id === editingId ? (data as MenuItem) : m))
        );
      } else {
        const { data, error: insertError } = await supabase
          .from("menu_items")
          .insert(payload)
          .select()
          .single();

        if (insertError) throw new Error(insertError.message);
        setMenuItems((prev) => [...prev, data as MenuItem]);
      }

      resetMenuForm();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to save menu item."));
    } finally {
      setSavingMenu(false);
    }
  }

  async function handleDeleteMenuItem(id: string) {
    if (!window.confirm("Are you sure you want to delete this menu item?")) {
      return;
    }
    setError(null);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from("menu_items")
        .delete()
        .eq("id", id);

      if (deleteError) throw new Error(deleteError.message);
      setMenuItems((prev) => prev.filter((m) => m.id !== id));
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to delete menu item."));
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
            Manage Menu
          </h1>
          <p className="mt-1 text-sm text-[#6E4E37]">
            Add, edit, or remove items from the bakery menu.
          </p>
        </div>

        <button
          onClick={startAddMenuItem}
          className="inline-flex items-center gap-2 rounded-lg bg-[#C87D32] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B06A24]"
        >
          <Plus className="h-4 w-4" />
          Add Menu Item
        </button>
      </div>

      {error && (
        <div className="mt-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showMenuForm && (
        <form
          onSubmit={handleSaveMenuItem}
          className="mt-8 rounded-2xl border border-amber-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-bold text-[#3B2314]">
            {editingId ? "Edit Menu Item" : "Add New Menu Item"}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#3B2314]">
                Name
              </label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#3B2314]">
                Category
              </label>
              <select
                value={itemCategory}
                onChange={(e) =>
                  setItemCategory(e.target.value as MenuCategory)
                }
                className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#3B2314]">
                Price ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#3B2314]">
                Image URL
              </label>
              <input
                type="url"
                value={itemImageUrl}
                onChange={(e) =>
                  setItemImageUrl(normalizeImageUrl(e.target.value))
                }
                placeholder="https://... (direct .jpg, .png, or .webp URL)"
                className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm"
              />
              {itemImageUrl && (
                <div className="mt-2 flex items-center gap-3">
                  <Image
                    key={itemImageUrl}
                    src={itemImageUrl}
                    alt="Preview"
                    width={48}
                    height={48}
                    unoptimized
                    className="h-12 w-12 rounded-lg border border-amber-200 object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                  <span className="text-xs text-[#6E4E37]">
                    Image preview (if blank, the URL is not a direct image)
                  </span>
                </div>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#3B2314]">
                Description
              </label>
              <textarea
                rows={2}
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-amber-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="available"
                type="checkbox"
                checked={itemAvailable}
                onChange={(e) => setItemAvailable(e.target.checked)}
                className="h-4 w-4 accent-[#C87D32]"
              />
              <label
                htmlFor="available"
                className="text-sm font-medium text-[#3B2314]"
              >
                Available on menu
              </label>
            </div>
          </div>

          <div className="mt-5 flex gap-3">
            <button
              type="submit"
              disabled={savingMenu}
              className="inline-flex items-center gap-2 rounded-lg bg-[#C87D32] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B06A24] disabled:opacity-60"
            >
              {savingMenu && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingId ? "Save Changes" : "Create Item"}
            </button>
            <button
              type="button"
              onClick={resetMenuForm}
              className="rounded-lg border border-amber-200 px-4 py-2 text-sm font-medium text-[#5C3D28] hover:bg-amber-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="mt-16 flex flex-col items-center justify-center gap-3 text-[#6E4E37]">
          <Loader2 className="h-8 w-8 animate-spin text-[#C87D32]" />
          <p className="text-sm">Loading menu items...</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {menuItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-[#3B2314]">{item.name}</h3>
                  <span className="font-bold text-[#C87D32]">
                    ${Number(item.price).toFixed(2)}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium uppercase text-[#8C6A52]">
                  {item.category} • {item.available ? "Available" : "Hidden"}
                </p>
                <p className="mt-2 text-sm text-[#6E4E37]">
                  {item.description}
                </p>
              </div>

              <div className="mt-4 flex gap-2 border-t border-amber-100 pt-3">
                <button
                  onClick={() => startEditMenuItem(item)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-amber-200 py-1.5 text-xs font-medium text-[#5C3D28] hover:bg-amber-50"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  onClick={() => handleDeleteMenuItem(item.id)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-red-600 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
