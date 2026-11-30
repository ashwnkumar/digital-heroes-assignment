"use client";

import { useActionState } from "react";
import { updateProfileAction, type ProfileFormState } from "@/app/actions/dashboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: ProfileFormState = { error: null };

export function ProfileForm({ profile }: { profile: { full_name: string | null; email: string; phone: string | null; company_name: string | null } }) {
  const [state, action, pending] = useActionState(updateProfileAction, initialState);

  return (
    <form action={action} className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="profile-name">Full name</Label>
        <Input id="profile-name" name="fullName" defaultValue={profile.full_name ?? ""} required maxLength={120} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-company">Business, studio or club</Label>
        <Input id="profile-company" name="companyName" defaultValue={profile.company_name ?? ""} maxLength={160} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-email">Email address</Label>
        <Input id="profile-email" value={profile.email} readOnly aria-describedby="profile-email-note" />
        <span id="profile-email-note" className="text-xs text-muted-foreground">This address is used to sign in.</span>
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-phone">Phone</Label>
        <Input id="profile-phone" name="phone" type="tel" autoComplete="tel" defaultValue={profile.phone ?? ""} maxLength={40} />
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-1 sm:col-span-2">
        <Button disabled={pending}>{pending ? "Saving…" : "Save details"}</Button>
        {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
        {state.message && <p role="status" className="text-sm text-muted-foreground">{state.message}</p>}
      </div>
    </form>
  );
}
