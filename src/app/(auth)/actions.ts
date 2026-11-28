"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/auth/site-url";
import { authErrorMessage, validateCredentials } from "@/lib/auth/validation";
import type { AuthState } from "@/lib/auth/types";

export async function login(_previousState: AuthState, formData: FormData): Promise<AuthState> {
  const input = validateCredentials(formData, "login");
  const values = { email: input.email };
  if (!input.valid) return { status: "error", fieldErrors: input.fieldErrors, values };

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: input.email, password: input.password });
    if (error || !data.session) return { status: "error", message: authErrorMessage(error?.code), values };
  } catch {
    return { status: "error", message: "로그인에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.", values };
  }

  revalidatePath("/", "layout");
  redirect("/account");
}

export async function signup(_previousState: AuthState, formData: FormData): Promise<AuthState> {
  const input = validateCredentials(formData, "signup");
  const values = { email: input.email, displayName: input.displayName };
  if (!input.valid) return { status: "error", fieldErrors: input.fieldErrors, values };

  let signedIn = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: { display_name: input.displayName },
        emailRedirectTo: `${getSiteUrl()}/auth/callback`,
      },
    });

    // Keep duplicate-account feedback indistinguishable from confirmation waiting.
    if (error && error.code !== "user_already_exists") {
      return { status: "error", message: authErrorMessage(error.code), values };
    }
    signedIn = !error && Boolean(data.session);
  } catch {
    return { status: "error", message: "가입 요청에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.", values };
  }

  if (signedIn) {
    revalidatePath("/", "layout");
    redirect("/account");
  }

  return {
    status: "success",
    message: "이메일의 가입 안내를 확인해 주세요. 이미 계정이 있다면 로그인해 주세요.",
    values,
  };
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  // Local sign-out clears this browser's session before attempting revocation.
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/login?notice=signed_out");
}
