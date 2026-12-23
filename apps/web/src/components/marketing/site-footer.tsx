import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-sm text-sm leading-relaxed text-ink-3">
            TAI reads public tenders, checks every requirement against your company and tells you whether to bid,
            with the clause behind each answer.
          </p>
        </div>
        <div>
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.14em] text-ink-3">Product</p>
          <ul className="space-y-2 text-sm text-ink-2">
            <li><Link className="hover:text-ink" href="/#how-it-works">How it works</Link></li>
            <li><Link className="hover:text-ink" href="/#features">Features</Link></li>
            <li><Link className="hover:text-ink" href="/demo">Guided demo</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.14em] text-ink-3">Account</p>
          <ul className="space-y-2 text-sm text-ink-2">
            <li><Link className="hover:text-ink" href="/login">Log in</Link></li>
            <li><Link className="hover:text-ink" href="/register">Create a workspace</Link></li>
            <li><Link className="hover:text-ink" href="/forgot-password">Reset password</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-5 py-5 text-xs text-ink-3">
          P2M project · demo data comes from a public UNDP Tunisia tender (ITB 01/2022).
        </p>
      </div>
    </footer>
  );
}
