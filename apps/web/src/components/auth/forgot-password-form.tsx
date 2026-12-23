"use client";

import { LoaderCircle, MailCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Field, FormMessage, inputClass } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { friendlyAuthError } from "@/lib/auth/redirect";
import { supabaseClient } from "@/lib/supabase/client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const { error: resetError } = await supabaseClient.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setPending(false);
    // Same message whether or not the account exists, so the form cannot be used to probe emails.
    if (resetError && !resetError.message.toLowerCase().includes("not found")) {
      setError(friendlyAuthError(resetError.message));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="space-y-3 rounded-2xl border border-line bg-white p-6 text-center">
        <MailCheck className="mx-auto size-10 text-brand" />
        <p className="font-display text-xl font-semibold text-ink">Check your inbox</p>
        <p className="text-sm text-ink-2">
          If an account exists for <strong className="text-ink">{email}</strong>, a link to choose a new password is on
          its way.
        </p>
      </div>
    );
  }

  return (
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
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <Button type="submit" size="lg" className="w-full" disabled={pending || !email.includes("@")}>
        {pending && <LoaderCircle className="animate-spin" />}
        {pending ? "Sending…" : "Send me a reset link"}
      </Button>
    </form>
  );
}
