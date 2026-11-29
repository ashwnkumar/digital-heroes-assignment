"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, Lock } from "lucide-react";
import {
  signInAction,
  signUpAction,
  type AuthActionState,
} from "@/app/actions/auth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: AuthActionState = { error: null, message: null };

export function LoginForm({
  redirectTo = "/dashboard",
  urlError,
}: {
  redirectTo?: string;
  urlError?: string;
}) {
  const [state, formAction, isPending] = useActionState(
    signInAction,
    INITIAL_STATE
  );
  const errorText =
    state.error ??
    (urlError === "auth_callback_failed"
      ? "Email verification link expired or invalid. Please sign in or request a new link."
      : null);

  return (
    <Card className="w-full max-w-md border-border/90 shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">
          <Lock className="size-3.5 text-[var(--brand)]" />
          Account Access
        </div>
        <CardTitle className="font-heading text-2xl">Sign in to Digital Heroes</CardTitle>
        <CardDescription>
          Customers manage designs, proofs, and reorders. Staff enter the
          production pipeline.
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <CardContent className="space-y-4">
          {errorText && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{errorText}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@studio.co"
              autoComplete="email"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-4 pt-2">
          <Button
            type="submit"
            disabled={isPending}
            className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            {isPending ? "Signing in..." : "Sign In"}
            <ArrowRight className="ml-2 size-4" />
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            New print buyer?{" "}
            <Link
              href="/signup"
              className="font-medium text-foreground underline underline-offset-4 hover:text-[var(--brand)]"
            >
              Create a customer account
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}

export function SignupForm() {
  const [state, formAction, isPending] = useActionState(
    signUpAction,
    INITIAL_STATE
  );

  return (
    <Card className="w-full max-w-md border-border/90 shadow-sm">
      <CardHeader className="space-y-2">
        <div className="font-mono text-xs uppercase tracking-wider text-[var(--brand)]">
          New Customer Account
        </div>
        <CardTitle className="font-heading text-2xl">
          Open a print account
        </CardTitle>
        <CardDescription>
          Save custom artwork, approve versioned proofs, and reorder past runs
          in one click.
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <CardContent className="space-y-4">
          {state.error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          {state.message && (
            <Alert className="border-[var(--workshop)]/40 bg-[var(--workshop)]/5 text-foreground">
              <CheckCircle2 className="size-4 text-[var(--workshop)]" />
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="fullName">Full Name</Label>
            <Input
              id="fullName"
              name="fullName"
              placeholder="Alex Mercer"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="companyName">Studio / Club / Company (Optional)</Label>
            <Input
              id="companyName"
              name="companyName"
              placeholder="Borderland Trail Events"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-email">Email Address</Label>
            <Input
              id="signup-email"
              name="email"
              type="email"
              placeholder="alex@company.com"
              autoComplete="email"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-password">Password (min 8 chars)</Label>
            <Input
              id="signup-password"
              name="password"
              type="password"
              minLength={8}
              placeholder="••••••••"
              autoComplete="new-password"
              required
            />
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-4 pt-2">
          <Button
            type="submit"
            disabled={isPending}
            className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            {isPending ? "Creating account..." : "Create Account"}
            <ArrowRight className="ml-2 size-4" />
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Already registered?{" "}
            <Link
              href="/login"
              className="font-medium text-foreground underline underline-offset-4 hover:text-[var(--brand)]"
            >
              Sign in here
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
