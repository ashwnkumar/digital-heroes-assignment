"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface ProfileFormState { error: string | null; message?: string | null }

export async function updateProfileAction(_previous: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const fullName = String(formData.get("fullName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const companyName = String(formData.get("companyName") ?? "").trim();
  if (!fullName || fullName.length > 120 || phone.length > 40 || companyName.length > 160) {
    return { error: "Enter a name and keep the profile fields within their length limits." };
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to update your profile." };
  const { error } = await supabase.from("profiles").update({ full_name: fullName, phone: phone || null, company_name: companyName || null, updated_at: new Date().toISOString() }).eq("id", user.id);
  if (error) return { error: "Could not save your profile. Please try again." };
  revalidatePath("/dashboard");
  return { error: null, message: "Profile saved." };
}
