import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import type { Profile } from "@/types/database";

export async function getCurrentUserProfile(): Promise<{
  userId: string | null;
  profile: Profile | null;
  configured: boolean;
}> {
  if (!hasSupabaseEnv()) {
    return { userId: null, profile: null, configured: false };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { userId: null, profile: null, configured: true };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return {
    userId: user.id,
    profile: (profile as Profile | null) ?? {
      id: user.id,
      email: user.email ?? "",
      full_name: (user.user_metadata?.full_name as string) ?? null,
      phone: null,
      company_name: (user.user_metadata?.company_name as string) ?? null,
      role: "customer",
      organization_id: null,
      account_status: "active",
    },
    configured: true,
  };
}

export async function requireAuth(redirectTo = "/dashboard") {
  const ctx = await getCurrentUserProfile();
  if (!ctx.configured) {
    return ctx;
  }
  if (!ctx.userId || !ctx.profile) {
    redirect(`/login?redirectTo=${encodeURIComponent(redirectTo)}`);
  }
  return ctx;
}

export async function requireAdmin() {
  const ctx = await requireAuth("/admin");
  if (!ctx.configured) {
    return ctx;
  }
  if (ctx.profile?.role !== "admin") {
    redirect("/dashboard?error=admin_required");
  }
  return ctx;
}
