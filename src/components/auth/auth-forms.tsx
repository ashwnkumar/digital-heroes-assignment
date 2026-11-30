"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";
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
      <CardHeader className="space-y-2 px-7 pt-7 sm:px-8 sm:pt-8">
        <CardTitle className="font-heading text-3xl tracking-tight">Welcome back</CardTitle>
        <CardDescription>
          Sign in to see your orders, saved designs and proofs.
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <CardContent className="space-y-5 px-7 sm:px-8">
          {errorText && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{errorText}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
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
        <CardFooter className="flex flex-col gap-4 px-7 pb-7 pt-2 sm:px-8 sm:pb-8">
          <Button
            type="submit"
            disabled={isPending}
            className="h-11 w-full"
          >
            {isPending ? "Signing in..." : "Sign in"}
            <ArrowRight className="ml-2 size-4" />
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            New print buyer?{" "}
            <Link
              href="/signup"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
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
      <CardHeader className="space-y-2 px-7 pt-7 sm:px-8 sm:pt-8">
        <CardTitle className="font-heading text-2xl">
          Create your account
        </CardTitle>
        <CardDescription>
          Keep your designs and orders together. Save artwork, review proofs and
          reorder when you need more.
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <CardContent className="space-y-5 px-7 sm:px-8">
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
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              name="fullName"
              placeholder="Alex Mercer"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="companyName">Business, studio or club <span className="text-muted-foreground">(optional)</span></Label>
            <Input
              id="companyName"
              name="companyName"
              placeholder="Borderland Trail Events"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-email">Email address</Label>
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
            <Label htmlFor="signup-password">Password <span className="text-muted-foreground">(8 characters or more)</span></Label>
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
        <CardFooter className="flex flex-col gap-4 px-7 pb-7 pt-2 sm:px-8 sm:pb-8">
          <Button
            type="submit"
            disabled={isPending}
            className="h-11 w-full"
          >
            {isPending ? "Creating account..." : "Create account"}
            <ArrowRight className="ml-2 size-4" />
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Already registered?{" "}
            <Link
              href="/login"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Sign in here
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
