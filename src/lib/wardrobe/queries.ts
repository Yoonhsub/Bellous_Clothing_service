import "server-only";
import { requireUser } from "@/lib/auth/session";
import { CATEGORIES, COLORS, SEASONS, STYLES, PAGE_SIZE } from "./options";
import { isUuid } from "./validation";
import type { WardrobeFilters } from "./types";

export async function getWardrobeItems(filters: WardrobeFilters = {}) {
  const { supabase, user } = await requireUser();
  const choices = { category: CATEGORIES, color: COLORS, season: SEASONS, style: STYLES };
  const selected: Partial<Record<"category" | "color" | "season" | "style", string>> = {};
  for (const key of ["category", "color", "season", "style"] as const) {
    if (choices[key].some(option => option.value === filters[key])) selected[key] = filters[key];
  }
  let countQuery = supabase.from("wardrobe_items").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  for (const [key, value] of Object.entries(selected)) countQuery = countQuery.eq(key, value);
  const { count, error: countError } = await countQuery;
  if (countError) throw new Error("옷장을 불러오지 못했어요.");
  const total = count ?? 0;
  const requestedPage = Number.isSafeInteger(filters.page) ? Math.max(1, filters.page ?? 1) : 1;
  const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / PAGE_SIZE)));
  let query = supabase.from("wardrobe_items").select("*").eq("user_id", user.id);
  for (const [key, value] of Object.entries(selected)) query = query.eq(key, value);
  const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) throw new Error("옷장을 불러오지 못했어요.");
  return { items: data ?? [], total, page, pageSize: PAGE_SIZE, hasFilters: Object.keys(selected).length > 0 };
}

export async function getWardrobeItem(id: string) {
  const { supabase, user } = await requireUser();
  if (!isUuid(id)) return null;
  const { data, error } = await supabase.from("wardrobe_items").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error) throw new Error("옷을 불러오지 못했어요.");
  return data;
}

export async function getWardrobeMaintenance() {
  const { supabase } = await requireUser();
  // The owner-scoped RPC also detects late uploads against removed tombstones.
  const { data, error } = await supabase.rpc("get_wardrobe_maintenance").single();
  if (error || !data) throw new Error("사진 상태를 불러오지 못했어요.");
  return { pendingImages: Number(data.pending_images), cleanupImages: Number(data.cleanup_images) };
}
