"use client";

import { CircleCheck, LoaderCircle, MailCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Field, FormMessage, inputClass } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { friendlyAuthError } from "@/lib/auth/redirect";
import { supabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const MIN_PASSWORD = 8;

export function RegisterForm() {
  const router = useRouter();
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);

  const passwordOk = password.length >= MIN_PASSWORD;
  const canSubmit = company.trim().length > 1 && email.includes("@") && passwordOk && !pending;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setPending(true);
    setError(null);
    const { data, error: signUpError } = await supabaseClient.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { company_name: company.trim() },
        emailRedirectTo: `${window.location.origin}/onboarding`,
      },
    });
    if (signUpError) {
      setError(friendlyAuthError(signUpError.message));
      setPending(false);
      return;
    }
    if (data.session) {
      router.replace("/onboarding");
      return;
    }
    setAwaitingConfirmation(true);
    setPending(false);
  }

  if (awaitingConfirmation) {
    return (
      <div className="space-y-4 rounded-2xl border border-line bg-white p-6 text-center">
        <MailCheck className="mx-auto size-10 text-brand" />
        <p className="font-display text-xl font-semibold text-ink">Check your inbox</p>
        <p className="text-sm text-ink-2">
          We sent a confirmation link to <strong className="text-ink">{email}</strong>. Open it to finish creating the{" "}
          {company.trim()} workspace.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field id="company" label="Company name">
        <input
          id="company"
          autoComplete="organization"
          required
          value={company}
          onChange={(event) => setCompany(event.target.value)}
          placeholder="Atlas Voyages"
          className={inputClass}
        />
      </Field>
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
      <Field id="password" label="Password">
        <PasswordInput
          id="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-describedby="password-rule"
        />
        <p
          id="password-rule"
          className={cn("flex items-center gap-1.5 text-xs transition-colors", passwordOk ? "text-success" : "text-ink-3")}
        >
          <CircleCheck className="size-3.5" /> At least {MIN_PASSWORD} characters
        </p>
      </Field>
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <Button type="submit" size="lg" className="w-full" disabled={!canSubmit}>
        {pending && <LoaderCircle className="animate-spin" />}
        {pending ? "Creating your workspace…" : "Create my workspace"}
      </Button>
      <p className="text-center text-xs text-ink-3">Your workspace is private to your company.</p>
    </form>
  );
}
