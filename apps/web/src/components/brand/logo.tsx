import Link from "next/link";
import { cn } from "@/lib/utils";

/** The mark: a tender page with one clause highlighted. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8", className)}>
      <rect x="5" y="3" width="22" height="26" rx="4" className="fill-ink" />
      <rect x="9.5" y="9" width="13" height="2" rx="1" className="fill-paper/45" />
      <rect x="8.5" y="13.2" width="15" height="4.2" rx="1.2" className="fill-highlight" />
      <rect x="9.5" y="14.3" width="10" height="2" rx="1" className="fill-ink" />
      <rect x="9.5" y="20" width="13" height="2" rx="1" className="fill-paper/45" />
      <rect x="9.5" y="24" width="8" height="2" rx="1" className="fill-paper/45" />
    </svg>
  );
}

export function Logo({
  href = "/",
  className,
  subtitle = true,
}: {
  href?: string;
  className?: string;
  subtitle?: boolean;
}) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="TAI home">
      <LogoMark className="transition-transform duration-300 group-hover:-rotate-6" />
      <span className="flex flex-col leading-none">
        <span className="font-display text-xl font-bold tracking-tight text-ink">TAI</span>
        {subtitle && (
          <span className="mt-0.5 text-[0.65rem] font-medium uppercase tracking-[0.18em] text-ink-3">
            Tender intelligence
          </span>
        )}
      </span>
    </Link>
  );
}
