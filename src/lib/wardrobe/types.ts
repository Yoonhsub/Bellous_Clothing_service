import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type WardrobeItem = Database["public"]["Tables"]["wardrobe_items"]["Row"];
export type WardrobeImage = Database["public"]["Tables"]["wardrobe_images"]["Row"];
export type WardrobeClient = SupabaseClient<Database>;
export type WardrobeField = "name" | "category" | "color" | "season" | "style" | "notes" | "image";
export type WardrobeState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<WardrobeField, string>>;
  itemId?: string;
  cleanupPending?: boolean;
};
export type WardrobeFilters = { category?: string; color?: string; season?: string; style?: string; page?: number };
