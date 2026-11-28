import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";

export function isAuthConfigured(): boolean {
  try {
    return getSupabaseConfig() !== null;
  } catch {
    return false;
  }
}

export async function getOptionalUser() {
  if (!isAuthConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data.user;
}

export async function requireUser() {
  if (!isAuthConfigured()) redirect("/login");
  const supabase = await createClient();
  // Ask Auth to verify this session; never authorize using an unverified cookie.
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { supabase, user: data.user };
}
