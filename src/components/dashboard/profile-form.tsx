"use client";

import { useActionState } from "react";
import { updateProfileAction, type ProfileFormState } from "@/app/actions/dashboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: ProfileFormState = { error: null };

export function ProfileForm({ profile }: { profile: { full_name: string | null; email: string; phone: string | null; company_name: string | null } }) {
  const [state, action, pending] = useActionState(updateProfileAction, initialState);
  return <form action={action} className="grid gap-4 sm:grid-cols-2">
    <div className="space-y-2"><Label htmlFor="profile-name">Full name</Label><Input id="profile-name" name="fullName" defaultValue={profile.full_name ?? ""} required maxLength={120} /></div>
    <div className="space-y-2"><Label htmlFor="profile-email">Email</Label><Input id="profile-email" value={profile.email} readOnly aria-describedby="profile-email-note" /><span id="profile-email-note" className="text-xs text-muted-foreground">Email is managed by your sign-in provider.</span></div>
    <div className="space-y-2"><Label htmlFor="profile-phone">Phone</Label><Input id="profile-phone" name="phone" type="tel" defaultValue={profile.phone ?? ""} maxLength={40} /></div>
    <div className="space-y-2"><Label htmlFor="profile-company">Company</Label><Input id="profile-company" name="companyName" defaultValue={profile.company_name ?? ""} maxLength={160} /></div>
    <div className="flex items-center gap-3 sm:col-span-2"><Button disabled={pending}>{pending ? "Saving…" : "Save profile"}</Button>{state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}{state.message && <p role="status" className="text-sm text-muted-foreground">{state.message}</p>}</div>
  </form>;
}
