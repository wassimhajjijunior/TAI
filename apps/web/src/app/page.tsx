import {
  ArrowRight,
  Building2,
  CircleCheck,
  CircleX,
  FileSearch,
  FileText,
  Languages,
  MessageSquareQuote,
  Quote,
  ShieldCheck,
  TriangleAlert,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { Marker, Reveal } from "@/components/brand/reveal";
import { DemoButton } from "@/components/marketing/demo-button";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { TenderScan } from "@/components/marketing/tender-scan";

/** Every number on this page was measured on the demo tender (UNDP Tunisia, ITB 01/2022). */
const STATS = [
  { value: "≈40 s", label: "from upload to GO/NO-GO on a 48-page tender" },
  { value: "424", label: "passages indexed and searchable, each with its source" },
  { value: "10/11", label: "test questions answered from the right clause (plain search: 4/11)" },
  { value: "EN ⇄ FR", label: "ask in English about a French tender, and vice versa" },
];

const STEPS = [
  {
    icon: Upload,
    title: "Drop the tender",
    body: "PDF, digital or scanned. TAI reads it page by page, with OCR when the PDF is a scan.",
  },
  {
    icon: FileSearch,
    title: "Every requirement, extracted",
    body: "Eligibility, financial, technical and administrative conditions are pulled out with the clause they come from.",
  },
  {
    icon: Building2,
    title: "Checked against your company",
    body: "Each requirement is matched to your company profile: met, missing, or needs review.",
  },
  {
    icon: ShieldCheck,
    title: "A verdict you can defend",
    body: "GO or NO-GO with the blocking reasons, then ask follow-up questions or draft your response.",
  },
];

const FAQ = [
  {
    q: "Which tenders does TAI handle?",
    a: "PDF tenders, digital or scanned, in French or English. The demo uses a real 48-page UNDP Tunisia tender for travel services.",
  },
  {
    q: "How does TAI know whether my company qualifies?",
    a: "You fill in a company profile once: registration country, certifications, turnover, references. Every extracted requirement is checked against it, and anything TAI cannot confirm is marked for review instead of guessed.",
  },
  {
    q: "Can I trust the answers?",
    a: "Every answer cites the passage it comes from, so you can check it in one click. If the tender does not contain the answer, TAI says so.",
  },
  {
    q: "Is my data separated from other companies?",
    a: "Yes. Each company gets its own workspace. The API checks who you are on every request, and the database refuses rows from another workspace (row-level security).",
  },
  {
    q: "What does the demo workspace contain?",
    a: "A sample travel agency profile and the analyzed UNDP tender. It is shared, so please do not upload confidential documents there; create your own workspace instead.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="paper-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_35%,transparent_75%)]" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-16 px-5 pb-28 pt-16 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
            <div>
              <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-ink-2 shadow-sm animate-rise">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                Tender intelligence for bid teams
              </p>
              <h1 className="font-display text-[2.6rem] font-bold leading-[1.04] text-ink sm:text-6xl animate-rise [animation-delay:80ms]">
                Know if a tender is worth bidding on, <Marker delay={700}>before you read it.</Marker>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-2 animate-rise [animation-delay:160ms]">
                TAI reads the tender, extracts every requirement, checks each one against your company and gives you a
                GO/NO-GO verdict with the clauses behind it. In under a minute.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-start animate-rise [animation-delay:240ms]">
                <DemoButton label="Try the live app" />
                <Link
                  href="/demo"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line-strong bg-white px-5 text-[0.95rem] font-medium text-ink transition-colors hover:border-ink/30"
                >
                  Take the 2-minute tour
                </Link>
              </div>
              <p className="mt-4 text-xs text-ink-3 animate-rise [animation-delay:320ms]">
                No sign-up: the live app opens a shared demo workspace.
              </p>
            </div>
            <div className="animate-rise [animation-delay:200ms] lg:pl-6">
              <TenderScan />
            </div>
          </div>
        </section>

        {/* Measured numbers */}
        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px bg-line lg:grid-cols-4">
            {STATS.map((stat, index) => (
              <Reveal key={stat.label} delay={index * 90} className="bg-white px-6 py-8">
                <p className="font-display text-4xl font-bold tracking-tight text-ink">{stat.value}</p>
                <p className="mt-2 text-sm leading-snug text-ink-3">{stat.label}</p>
              </Reveal>
            ))}
          </div>
          <p className="mx-auto max-w-6xl px-5 py-3 font-mono text-[0.68rem] text-ink-3">
            Measured on the demo tender. Retrieval score from the project&apos;s evaluation script (11 hand-checked questions).
          </p>
        </section>

        {/* Problem */}
        <section className="mx-auto max-w-6xl px-5 py-24">
          <Reveal className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-end">
            <h2 className="font-display text-4xl font-bold leading-tight text-ink sm:text-5xl">
              The disqualifying clause is always on page 37.
            </h2>
            <p className="text-lg leading-relaxed text-ink-2">
              Bid teams spend days reading tenders they should never answer. One missing registration, one certification
              you do not hold, and the whole response is rejected. TAI finds those clauses first, so your team only
              writes the bids it can win.
            </p>
          </Reveal>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 bg-ink py-24 text-paper">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-highlight">How it works</p>
              <h2 className="mt-3 max-w-2xl font-display text-4xl font-bold leading-tight sm:text-5xl">
                From a 48-page PDF to a decision, in four steps.
              </h2>
            </Reveal>
            <ol className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ icon: Icon, title, body }, index) => (
                <Reveal as="li" key={title} delay={index * 110} className="relative rounded-2xl border border-paper/10 bg-paper/[0.04] p-6">
                  <div className="mb-8 flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-xl bg-highlight text-ink">
                      <Icon className="size-5" />
                    </span>
                    <span className="font-mono text-sm text-paper/40">0{index + 1}</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-paper/70">{body}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 mx-auto max-w-6xl space-y-28 px-5 py-28">
          {/* Verdict */}
          <div className="grid items-center gap-14 lg:grid-cols-2">
            <Reveal>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-brand">Qualification</p>
              <h2 className="mt-3 font-display text-4xl font-bold leading-tight text-ink">
                A verdict, <Marker delay={0}>with its reasons.</Marker>
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-2">
                TAI does not just score a tender. It tells you which requirement blocks you, where it is written and
                what you already meet, so the go/no-go meeting takes five minutes.
              </p>
            </Reveal>
            <Reveal delay={120}>
              <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
                <div className="flex items-start justify-between gap-4 border-b border-line pb-5">
                  <div>
                    <p className="text-sm text-ink-3">Services de voyages · UNDP Tunisia</p>
                    <p className="mt-1 font-display text-2xl font-bold text-ink">Do not bid</p>
                  </div>
                  <span className="rounded-lg bg-danger px-3 py-1.5 font-display text-sm font-bold text-white">NO-GO</span>
                </div>
                <ul className="mt-5 space-y-2 text-sm">
                  <li className="flex gap-3 rounded-xl bg-danger-soft p-3">
                    <CircleX className="mt-0.5 size-4 shrink-0 text-danger" />
                    <span>
                      <span className="font-semibold text-danger-strong">Blocking:</span>{" "}
                      <span className="text-ink-2">must be registered in Tunisia. Your company is registered in Rabat, Morocco.</span>
                    </span>
                  </li>
                  <li className="flex gap-3 px-3 py-2">
                    <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" />
                    <span className="text-ink-2">Turnover of at least 1.4M TND: yours is ≈13.5M TND</span>
                  </li>
                  <li className="flex gap-3 px-3 py-2">
                    <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" />
                    <span className="text-ink-2">10 years of experience: you have 12</span>
                  </li>
                  <li className="flex gap-3 px-3 py-2">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" />
                    <span className="text-ink-2">Bid security of 3000 TND: not in your profile, needs review</span>
                  </li>
                </ul>
                <p className="mt-4 border-t border-line pt-3 font-mono text-[0.68rem] text-ink-3">
                  19 requirements · 5 met · 1 blocking · 13 to review
                </p>
              </div>
            </Reveal>
          </div>

          {/* Ask */}
          <div className="grid items-center gap-14 lg:grid-cols-2">
            <Reveal className="lg:order-2">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-brand">Ask the tender</p>
              <h2 className="mt-3 font-display text-4xl font-bold leading-tight text-ink">
                Answers that <Marker delay={0}>quote the source.</Marker>
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-2">
                Ask anything, in your language. TAI rewrites your question in the tender&apos;s wording, finds the
                clause that holds the value, and shows it next to the answer.
              </p>
              <p className="mt-4 inline-flex items-center gap-2 text-sm text-ink-3">
                <Languages className="size-4" />
                Asked in English, answered from a French clause.
              </p>
            </Reveal>
            <Reveal delay={120} className="lg:order-1">
              <div className="space-y-3 rounded-2xl border border-line bg-white p-6 shadow-card">
                <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-sm text-paper">
                  What is the submission deadline?
                </div>
                <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-brand-softer px-4 py-3 text-sm text-ink">
                  The submission deadline is <strong>Monday, 6 June 2022 at 11:59 a.m. Eastern Standard Time</strong>.
                </div>
                <figure className="rounded-xl border border-line bg-paper p-4">
                  <figcaption className="mb-2 inline-flex items-center gap-1.5 font-mono text-[0.68rem] uppercase tracking-wider text-ink-3">
                    <Quote className="size-3" /> Source · data sheet, item 14
                  </figcaption>
                  <blockquote className="text-sm leading-relaxed text-ink-2">
                    14 · 23 · <span className="marker">Date limite de dépôt des offres : Le lundi 6 juin 2022 à 11h59</span>,
                    Eastern Standard Time
                  </blockquote>
                </figure>
              </div>
            </Reveal>
          </div>

          {/* Draft */}
          <div className="grid items-center gap-14 lg:grid-cols-2">
            <Reveal>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-brand">Response draft</p>
              <h2 className="mt-3 font-display text-4xl font-bold leading-tight text-ink">
                A first draft, <Marker delay={0}>built from both sides.</Marker>
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-2">
                When you decide to bid, TAI drafts the technical response from the tender&apos;s requirements and your
                company profile. Edit it in the browser and export it to Word.
              </p>
            </Reveal>
            <Reveal delay={120}>
              <div className="relative rounded-2xl border border-line bg-white p-6 shadow-card">
                <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
                  <FileText className="size-4 text-brand" />
                  Technical response · draft 1
                </div>
                <div className="space-y-2.5">
                  <div className="h-2.5 w-1/2 rounded-full bg-ink/80" />
                  <div className="h-2 w-full rounded-full bg-muted" />
                  <div className="h-2 w-11/12 rounded-full bg-muted" />
                  <div className="h-2 w-4/5 rounded-full bg-highlight/70" />
                  <div className="h-2 w-full rounded-full bg-muted" />
                  <div className="mt-5 h-2.5 w-2/5 rounded-full bg-ink/80" />
                  <div className="h-2 w-full rounded-full bg-muted" />
                  <div className="h-2 w-3/4 rounded-full bg-muted" />
                </div>
                <span className="absolute -bottom-4 right-6 inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-paper shadow-lift">
                  Export .docx <ArrowRight className="size-3" />
                </span>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Under the hood */}
        <section className="border-y border-line bg-white py-24">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-brand">Under the hood</p>
              <h2 className="mt-3 font-display text-4xl font-bold leading-tight text-ink">Built like a product, measured like one.</h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-2">
                An event-driven pipeline of workers, each doing one job, with every improvement checked against a test
                set rather than a feeling.
              </p>
            </Reveal>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {[
                {
                  title: "Pipeline",
                  body: "Upload → OCR → language analysis → embeddings → compliance → answers, as separate workers connected by RabbitMQ. Each stage reports progress live.",
                },
                {
                  title: "Retrieval",
                  body: "Question rewriting, table-of-contents filtering and LLM re-ranking on top of pgvector search took the right-clause rate from 4/11 to 10/11.",
                },
                {
                  title: "Isolation",
                  body: "Supabase Auth on every request and row-level security in Postgres: one company never sees another's tenders.",
                },
              ].map((item, index) => (
                <Reveal key={item.title} delay={index * 100} className="rounded-2xl border border-line bg-paper p-6">
                  <h3 className="font-display text-lg font-semibold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-2">{item.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 mx-auto max-w-3xl px-5 py-24">
          <Reveal>
            <h2 className="font-display text-4xl font-bold text-ink">Questions</h2>
          </Reveal>
          <div className="mt-10 divide-y divide-line border-y border-line">
            {FAQ.map((item) => (
              <details key={item.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-left font-medium text-ink [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-ink-3 transition-transform duration-300 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 pr-12 leading-relaxed text-ink-2">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-5 pb-24">
          <Reveal className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-ink px-8 py-16 text-center text-paper sm:px-16">
            <div className="paper-grid absolute inset-0 opacity-[0.12] invert" aria-hidden="true" />
            <div className="relative">
              <MessageSquareQuote className="mx-auto mb-5 size-8 text-highlight" />
              <h2 className="mx-auto max-w-2xl font-display text-4xl font-bold leading-tight sm:text-5xl">
                Your next tender, read in under a minute.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-paper/70">
                Open the demo workspace, or create your own and upload a tender you are considering.
              </p>
              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row sm:items-start">
                <DemoButton label="Try the live app" variant="highlight" />
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-paper/25 px-5 text-[0.95rem] font-medium text-paper transition-colors hover:bg-paper/10"
                >
                  Create a workspace
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
