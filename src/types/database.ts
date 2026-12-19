export type UserRole = "customer" | "admin";

export type MenuCategory = "Pastries" | "Breads" | "Cakes" | "Drinks";

export interface Profile {
  id: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: MenuCategory;
  image_url: string;
  available: boolean;
  created_at: string;
}

export type BookingStatus = "pending" | "confirmed" | "cancelled";

export interface Booking {
  id: string;
  user_id: string;
  name: string;
  email: string;
  phone: string;
  booking_date: string;
  booking_time: string;
  guests: number;
  status: BookingStatus;
  idempotency_key: string;
  created_at: string;
}
