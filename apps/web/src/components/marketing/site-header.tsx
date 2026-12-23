"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/demo", label: "Guided demo" },
  { href: "/#faq", label: "FAQ" },
];

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 transition-[background-color,border-color,box-shadow] duration-300",
        scrolled || open ? "border-b border-line bg-paper/90 backdrop-blur-md" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav className="hidden items-center gap-7 md:flex" aria-label="Site">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-sm font-medium text-ink-2 transition-colors hover:text-ink">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-2 transition-colors hover:text-ink">
            Log in
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-paper shadow-sm transition-colors hover:bg-ink/90"
          >
            Get started
          </Link>
        </div>
        <button
          type="button"
          className="grid size-9 place-items-center rounded-lg border border-line bg-white text-ink-2 md:hidden"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="size-[18px]" /> : <Menu className="size-[18px]" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-line px-5 pb-5 pt-3 md:hidden animate-in fade-in slide-in-from-top-2">
          <nav className="flex flex-col" aria-label="Site">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="py-2.5 text-base font-medium text-ink-2"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link href="/login" className="rounded-lg border border-line bg-white py-2.5 text-center text-sm font-semibold text-ink">
              Log in
            </Link>
            <Link href="/register" className="rounded-lg bg-ink py-2.5 text-center text-sm font-semibold text-paper">
              Get started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
