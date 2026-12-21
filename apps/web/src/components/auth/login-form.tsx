"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { FormMessage, Field, inputClass } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { DemoButton } from "@/components/marketing/demo-button";
import { Button } from "@/components/ui/button";
import { friendlyAuthError, safeNextPath } from "@/lib/auth/redirect";
import { supabaseClient } from "@/lib/supabase/client";

const REASONS: Record<string, { tone: "info" | "success"; text: string }> = {
  expired: { tone: "info", text: "Your session has expired. Log in again to continue where you left off." },
  "signed-out": { tone: "success", text: "You are signed out." },
  "password-updated": { tone: "success", text: "Password updated. Log in with your new password." },
};

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const reason = REASONS[params.get("reason") ?? ""];

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabaseClient.auth.getSession().then(({ data }) => {
      if (data.session && !params.get("reason")) router.replace(next);
    });
  }, [router, next, params]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const { error: signInError } = await supabaseClient.auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) {
      setError(friendlyAuthError(signInError.message));
      setPending(false);
      return;
    }
    router.replace(next);
  }

  return (
    <div className="space-y-6">
      {reason && <FormMessage tone={reason.tone}>{reason.text}</FormMessage>}
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field id="email" label="Work email">
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            className={inputClass}
          />
        </Field>
        <Field
          id="password"
          label="Password"
          hint={
            <Link href="/forgot-password" className="text-xs font-medium text-brand hover:underline">
              Forgot password?
            </Link>
          }
        >
          <PasswordInput
            id="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        {error && <FormMessage tone="error">{error}</FormMessage>}
        <Button type="submit" size="lg" className="w-full" disabled={pending || !email || !password}>
          {pending && <LoaderCircle className="animate-spin" />}
          {pending ? "Signing in…" : "Log in"}
        </Button>
      </form>

      <div className="flex items-center gap-3 text-xs text-ink-3">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
      <DemoButton label="Explore the demo workspace" variant="outline" className="[&_button]:w-full" />
    </div>
  );
}
