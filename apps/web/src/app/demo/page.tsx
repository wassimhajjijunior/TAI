import type { Metadata } from "next";
import { DemoTour } from "@/components/marketing/demo-tour";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";

export const metadata: Metadata = {
  title: "Guided demo",
  description: "Follow TAI through a real 48-page UNDP tender: reading, requirements, verdict and cited answers.",
};

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-12">
        <div className="mb-12 max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-brand">Guided demo · 2 minutes</p>
          <h1 className="mt-3 font-display text-4xl font-bold leading-tight text-ink sm:text-5xl">
            Watch TAI decide on a real tender.
          </h1>
          <p className="mt-4 text-lg text-ink-2">
            A travel agency, a 48-page UNDP tender, and one question: should we bid? Every figure below comes from an
            actual run.
          </p>
        </div>
        <DemoTour />
      </main>
      <SiteFooter />
    </div>
  );
}
