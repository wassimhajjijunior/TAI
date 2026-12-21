import { CircleCheck, Quote } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";

/** Split layout for every auth screen: the form on the left, the product promise on the right. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1fr_minmax(0,0.95fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="font-display text-3xl font-bold text-ink animate-rise">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-2 animate-rise [animation-delay:60ms]">{subtitle}</p>}
          <div className="mt-8 animate-rise [animation-delay:120ms]">{children}</div>
          {footer && <div className="mt-8 text-sm text-ink-3">{footer}</div>}
        </main>
        <p className="text-xs text-ink-3">
          <Link href="/" className="hover:text-ink">
            ← Back to the site
          </Link>
        </p>
      </div>

      <aside className="relative hidden overflow-hidden bg-ink p-12 text-paper lg:flex lg:flex-col lg:justify-between">
        <div className="paper-grid absolute inset-0 opacity-[0.1] invert" aria-hidden="true" />
        <div className="relative">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-highlight">Tender intelligence</p>
          <p className="mt-6 max-w-md font-display text-4xl font-bold leading-tight">
            Read the tender in a minute. Spend your days on the bids you can win.
          </p>
        </div>

        <figure className="relative max-w-md rounded-2xl border border-paper/10 bg-paper/[0.06] p-6 backdrop-blur-sm">
          <figcaption className="mb-3 inline-flex items-center gap-1.5 font-mono text-[0.68rem] uppercase tracking-wider text-paper/50">
            <Quote className="size-3" /> From the demo run · UNDP Tunisia tender
          </figcaption>
          <p className="text-paper/90">
            &ldquo;Le prestataire doit être enregistré auprès des autorités compétentes en Tunisie&rdquo;
          </p>
          <p className="mt-4 rounded-lg bg-danger px-3 py-2 text-sm font-semibold text-white">
            NO-GO · the demo company is registered in Morocco
          </p>
          <ul className="mt-5 space-y-2 text-sm text-paper/75">
            {["19 requirements checked, verdict in about 40 seconds", "Every answer cites its clause", "Your workspace stays private"].map(
              (line) => (
                <li key={line} className="flex items-center gap-2">
                  <CircleCheck className="size-4 text-highlight" /> {line}
                </li>
              ),
            )}
          </ul>
        </figure>
      </aside>
    </div>
  );
}

export function FormMessage({ tone, children }: { tone: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-danger/20 bg-danger-soft text-danger-strong",
    success: "border-success/20 bg-success-soft text-success",
    info: "border-brand/15 bg-brand-softer text-ink-2",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        {hint}
      </div>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  "h-11 w-full rounded-xl border border-line-strong bg-white px-3.5 text-[0.95rem] text-ink shadow-sm outline-none transition-[border-color,box-shadow] placeholder:text-ink-3/70 focus:border-brand-2 focus:ring-4 focus:ring-brand-2/15 aria-invalid:border-danger aria-invalid:ring-danger/15";
