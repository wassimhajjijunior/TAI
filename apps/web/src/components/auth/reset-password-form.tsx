"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { Field, FormMessage } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { friendlyAuthError } from "@/lib/auth/redirect";
import { supabaseClient } from "@/lib/supabase/client";

const MIN_PASSWORD = 8;

/** Landing page of the reset email: the link signs the user in for recovery, then they pick a password. */
export function ResetPasswordForm() {
  const router = useRouter();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { data } = supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    supabaseClient.auth.getSession().then(({ data: current }) => setReady((value) => value || Boolean(current.session)));
    const timeout = window.setTimeout(() => setReady((value) => value ?? false), 2500);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timeout);
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setPending(true);
    setError(null);
    const { error: updateError } = await supabaseClient.auth.updateUser({ password });
    if (updateError) {
      setError(friendlyAuthError(updateError.message));
      setPending(false);
      return;
    }
    await supabaseClient.auth.signOut();
    router.replace("/login?reason=password-updated");
  }

  if (ready === null) {
    return <p className="text-sm text-ink-3">Checking your reset link…</p>;
  }

  if (!ready) {
    return (
      <div className="space-y-4">
        <FormMessage tone="error">This reset link is invalid or has expired.</FormMessage>
        <Link href="/forgot-password" className="text-sm font-semibold text-brand hover:underline">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field id="password" label="New password">
        <PasswordInput
          id="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </Field>
      <Field id="confirm" label="Repeat it">
        <PasswordInput
          id="confirm"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </Field>
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <Button type="submit" size="lg" className="w-full" disabled={pending || password.length < MIN_PASSWORD || !confirm}>
        {pending && <LoaderCircle className="animate-spin" />}
        {pending ? "Saving…" : "Save my new password"}
      </Button>
    </form>
  );
}
