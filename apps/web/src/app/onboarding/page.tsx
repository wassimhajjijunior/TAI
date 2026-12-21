"use client";

import { ArrowRight, Building2, CircleCheck, FileSearch, LoaderCircle, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { Field, FormMessage, inputClass } from "@/components/auth/auth-shell";
import { RequireAuth, SessionProvider } from "@/components/auth/session-provider";
import { Logo } from "@/components/brand/logo";
import { useWorkspace, WorkspaceProvider } from "@/components/layout/workspace-provider";
import { Button } from "@/components/ui/button";
import { getCompanyProfile, updateCompanyProfile } from "@/lib/api/company";
import { cn } from "@/lib/utils";
import type { CompanyProfile } from "@/types";

type ProfileKey = "name" | "address" | "certifications" | "experience" | "annual_revenue" | "sectors";

const FIELDS: { key: ProfileKey; label: string; placeholder: string; why: string }[] = [
  { key: "name", label: "Company name", placeholder: "Atlas Voyages", why: "Shown on drafts" },
  {
    key: "address",
    label: "Registered address",
    placeholder: "Avenue Mohammed V, Rabat, Morocco",
    why: "Tenders often require local registration",
  },
  { key: "certifications", label: "Certifications", placeholder: "ISO 9001, IATA", why: "Matched against required certifications" },
  { key: "experience", label: "Years of experience", placeholder: "12", why: "Compared with minimum experience" },
  { key: "annual_revenue", label: "Annual revenue", placeholder: "45M MAD", why: "Compared with turnover thresholds" },
  { key: "sectors", label: "Activity sectors", placeholder: "Business travel, events", why: "Used when drafting responses" },
];

function Steps({ current }: { current: 1 | 2 }) {
  return (
    <ol className="flex items-center gap-3 text-sm" aria-label="Setup progress">
      {[
        { n: 1, label: "Your company", icon: Building2 },
        { n: 2, label: "First tender", icon: FileSearch },
      ].map(({ n, label, icon: Icon }) => (
        <li key={n} className="flex items-center gap-3">
          {n > 1 && <span className="h-px w-8 bg-line-strong" aria-hidden="true" />}
          <span
            className={cn(
              "flex items-center gap-2 rounded-full px-3 py-1.5 font-medium",
              n === current ? "bg-ink text-paper" : n < current ? "bg-success-soft text-success" : "bg-muted text-ink-3",
            )}
            aria-current={n === current ? "step" : undefined}
          >
            {n < current ? <CircleCheck className="size-4" /> : <Icon className="size-4" />}
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Onboarding() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const [step, setStep] = useState<1 | 2>(1);
  const [profile, setProfile] = useState<Partial<CompanyProfile>>({});
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (workspace?.is_demo) router.replace("/dashboard");
  }, [workspace, router]);

  useEffect(() => {
    getCompanyProfile()
      .then((current) => setProfile(current))
      .catch(() => setProfile({}))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded && workspace && !profile.name) {
      setProfile((current) => ({ ...current, name: workspace.tenant.name }));
    }
  }, [loaded, workspace, profile.name]);

  const filled = FIELDS.filter((field) => String(profile[field.key] ?? "").trim()).length;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateCompanyProfile({ ...profile, name: String(profile.name ?? "").trim() || workspace?.tenant.name || "" });
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-6">
        <Logo href="/dashboard" />
        <Link href="/dashboard" className="text-sm font-medium text-ink-3 hover:text-ink">
          Skip setup
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-20 pt-6">
        <Steps current={step} />

        {step === 1 && (
          <section className="mt-10 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <h1 className="font-display text-4xl font-bold text-ink">
              Welcome{workspace ? `, ${workspace.tenant.name}` : ""}.
            </h1>
            <p className="mt-3 max-w-xl text-lg text-ink-2">
              TAI checks every tender requirement against these facts. The more you fill in, the fewer items end up in
              &ldquo;to review&rdquo;. You can change them later.
            </p>

            <form onSubmit={onSubmit} className="mt-10 space-y-6 rounded-2xl border border-line bg-white p-6 shadow-card sm:p-8">
              <div className="grid gap-5 sm:grid-cols-2">
                {FIELDS.map((field) => (
                  <Field
                    key={field.key}
                    id={field.key}
                    label={field.label}
                    hint={<span className="text-[0.7rem] text-ink-3">{field.why}</span>}
                  >
                    <input
                      id={field.key}
                      value={String(profile[field.key] ?? "")}
                      onChange={(event) => setProfile((current) => ({ ...current, [field.key]: event.target.value }))}
                      placeholder={field.placeholder}
                      className={inputClass}
                      disabled={!loaded}
                    />
                  </Field>
                ))}
              </div>
              {error && <FormMessage tone="error">{error}</FormMessage>}
              <div className="flex flex-col-reverse items-stretch justify-between gap-4 border-t border-line pt-6 sm:flex-row sm:items-center">
                <p className="text-sm text-ink-3">
                  {filled} of {FIELDS.length} filled
                </p>
                <Button type="submit" size="lg" disabled={saving || !loaded}>
                  {saving ? <LoaderCircle className="animate-spin" /> : null}
                  {saving ? "Saving…" : "Save and continue"}
                  {!saving && <ArrowRight />}
                </Button>
              </div>
            </form>
          </section>
        )}

        {step === 2 && (
          <section className="mt-10 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <h1 className="font-display text-4xl font-bold text-ink">Now, a tender.</h1>
            <p className="mt-3 max-w-xl text-lg text-ink-2">
              Upload a tender you are considering. In about a minute you will have its requirements, a GO/NO-GO verdict
              and a place to ask questions about it.
            </p>
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              <Link
                href="/dashboard/tenders/new"
                className="group rounded-2xl border-2 border-ink bg-ink p-6 text-paper transition-transform hover:-translate-y-0.5"
              >
                <Upload className="size-6 text-highlight" />
                <p className="mt-6 font-display text-xl font-semibold">Upload a tender</p>
                <p className="mt-1 text-sm text-paper/70">PDF, digital or scanned</p>
                <ArrowRight className="mt-6 size-5 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/dashboard"
                className="group rounded-2xl border border-line bg-white p-6 transition-transform hover:-translate-y-0.5"
              >
                <Building2 className="size-6 text-brand" />
                <p className="mt-6 font-display text-xl font-semibold text-ink">Go to my workspace</p>
                <p className="mt-1 text-sm text-ink-3">I will upload one later</p>
                <ArrowRight className="mt-6 size-5 text-ink-3 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <SessionProvider>
      <RequireAuth>
        <WorkspaceProvider>
          <Onboarding />
        </WorkspaceProvider>
      </RequireAuth>
    </SessionProvider>
  );
}
