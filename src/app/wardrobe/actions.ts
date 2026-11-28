"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { readText } from "@/lib/auth/validation";
import { saveWardrobe, deleteWardrobe, cleanupWardrobeImages } from "@/lib/wardrobe/service";
import type { WardrobeState } from "@/lib/wardrobe/types";

export async function saveWardrobeItem(_previous: WardrobeState, form: FormData): Promise<WardrobeState> {
  const { supabase, user } = await requireUser();
  let result: WardrobeState;
  try { result = await saveWardrobe(supabase, user.id, form); }
  catch { result = { status: "error", message: "연결이 원활하지 않아요. 입력한 내용을 유지한 채 다시 저장해 주세요." }; }
  revalidatePath("/wardrobe", "layout");
  if (result.status === "success" && result.itemId) redirect(`/wardrobe/${result.itemId}?notice=${result.cleanupPending ? "cleanup" : "saved"}`);
  return result;
}

export async function deleteWardrobeItem(_previous: WardrobeState, form: FormData): Promise<WardrobeState> {
  const { supabase, user } = await requireUser();
  let result: WardrobeState;
  try { result = await deleteWardrobe(supabase, user.id, readText(form, "id")); }
  catch { result = { status: "error", message: "삭제를 마무리하지 못했어요. 다시 시도하면 남은 작업을 이어서 처리해요." }; }
  revalidatePath("/wardrobe", "layout");
  if (result.status === "success") redirect("/wardrobe?notice=deleted");
  return result;
}

export async function retryWardrobeCleanup(): Promise<WardrobeState> {
  const { supabase, user } = await requireUser();
  let complete = false;
  try { complete = await cleanupWardrobeImages(supabase, user.id); } catch { /* Retry remains available. */ }
  revalidatePath("/wardrobe", "layout");
  return complete
    ? { status: "success", message: "남아 있던 사진을 정리했어요." }
    : { status: "error", message: "정리가 끝나지 않은 사진이 있어요. 잠시 후 다시 시도해 주세요." };
}
