"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { readText } from "@/lib/auth/validation";
import type { ProfileState } from "@/lib/auth/types";

export async function updateProfile(_previousState: ProfileState, formData: FormData): Promise<ProfileState> {
  const { supabase, user } = await requireUser();
  const displayName = readText(formData, "displayName").trim();
  if (!displayName || [...displayName].length > 50) {
    return { status: "error", message: "닉네임을 1~50자로 입력해 주세요.", displayName };
  }

  try {
    // Ignore any supplied owner ID. RLS independently enforces the same owner.
    const { error } = await supabase.from("profiles")
      .update({ display_name: displayName }).eq("id", user.id).select("id").single();
    if (error) return { status: "error", message: "닉네임을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.", displayName };
  } catch {
    return { status: "error", message: "연결이 원활하지 않아요. 다시 시도해 주세요.", displayName };
  }

  revalidatePath("/account");
  return { status: "success", message: "닉네임을 저장했어요.", displayName };
}
