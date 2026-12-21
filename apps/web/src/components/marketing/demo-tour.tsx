"use client";

import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  CircleX,
  FileText,
  MessageSquareQuote,
  Quote,
  ScanText,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DemoButton } from "@/components/marketing/demo-button";
import { cn } from "@/lib/utils";

/*
 * Everything below is a snapshot of the real run on the demo tender (UNDP Tunisia, ITB 01/2022):
 * pipeline timings from the smoke test, requirement results from the compliance worker,
 * answers from the RAG endpoint with the passages they cite.
 */

const PIPELINE = [
  { stage: "Upload received", at: "0 s", detail: "48-page PDF, French" },
  { stage: "Text extracted", at: "+6 s", detail: "Digital PDF read locally; scans go through OCR" },
  { stage: "Language analysis", at: "+9 s", detail: "Split into 424 passages, language detected: French" },
  { stage: "Indexed for search", at: "+33 s", detail: "424 passages embedded (1024 dimensions)" },
  { stage: "Qualification done", at: "+39 s", detail: "19 requirements checked against the company profile" },
];

type Status = "met" | "review" | "block";

const REQUIREMENTS: { text: string; finding: string; category: string; status: Status }[] = [
  {
    category: "Legal",
    text: "Must be legally registered in Tunisia and authorized to operate there",
    finding: "Company is registered in Rabat, Morocco",
    status: "block",
  },
  {
    category: "Financial",
    text: "Annual turnover of at least 1,400,000 TND over the last 3 years",
    finding: "45M MAD ≈ 13.5M TND",
    status: "met",
  },
  { category: "Experience", text: "At least 10 years of relevant experience", finding: "12 years", status: "met" },
  {
    category: "Experience",
    text: "At least 3 contracts of similar value and complexity in the last 7 years",
    finding: "Travel management for 3 international agencies (2019–2024)",
    status: "met",
  },
  {
    category: "Technical",
    text: "Relevant professional certifications",
    finding: "IATA and ISO 9001:2015",
    status: "met",
  },
  { category: "Administrative", text: "Offer written in French", finding: "Company works in French", status: "met" },
  {
    category: "Financial",
    text: "Bid security of 3000 TND",
    finding: "Not stated in the company profile",
    status: "review",
  },
  {
    category: "Other",
    text: "ISO 14001 or ISO 14064 (or equivalent) environmental accreditation",
    finding: "Only ISO 9001:2015 on file",
    status: "review",
  },
];

const ANSWERS = [
  {
    q: "What is the submission deadline?",
    a: "Monday, 6 June 2022 at 11:59 a.m. Eastern Standard Time.",
    source: "Data sheet, item 14",
    quote: "Date limite de dépôt des offres : Le lundi 6 juin 2022 à 11h59, Eastern Standard Time",
  },
  {
    q: "How long must the offer remain valid?",
    a: "90 days.",
    source: "Data sheet, item 5",
    quote: "Durée de validité de l’offre : 90 days",
  },
  {
    q: "What is the amount of the bid security?",
    a: "3000 TND, as a bank guarantee or a bank/certified cheque.",
    source: "Data sheet, item 6",
    quote: "Garantie de soumission : Required in the amount of 3000 TND",
  },
];

const STEPS = [
  { id: "tender", title: "The tender", icon: FileText },
  { id: "reading", title: "Reading it", icon: ScanText },
  { id: "requirements", title: "Requirements", icon: ShieldCheck },
  { id: "verdict", title: "The verdict", icon: Sparkles },
  { id: "ask", title: "Ask questions", icon: MessageSquareQuote },
  { id: "next", title: "Your turn", icon: ArrowRight },
] as const;

function StatusIcon({ status }: { status: Status }) {
  if (status === "met") return <CircleCheck className="size-4 shrink-0 text-success" aria-label="Met" />;
  if (status === "review") return <TriangleAlert className="size-4 shrink-0 text-warn" aria-label="To review" />;
  return <CircleX className="size-4 shrink-0 text-danger" aria-label="Blocking" />;
}

function StepTender() {
  return (
    <div className="space-y-6">
      <p className="text-lg leading-relaxed text-ink-2">
        A real public tender: the UNDP in Tunisia is looking for travel agencies to serve UN agencies for up to three
        years. Our demo company, <strong className="text-ink">Atlas Voyages Pro</strong>, is a Moroccan travel agency
        wondering whether to bid.
      </p>
      <dl className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
        {[
          ["Buyer", "UNDP Tunisia, for UN agencies"],
          ["Reference", "ITB 01/2022 · Services de voyages"],
          ["Document", "48 pages · French"],
          ["Deadline", "6 June 2022, 11:59 EST"],
          ["Contract", "1-year framework, renewable up to 3 years"],
          ["Award", "Lowest-priced technically compliant offers (max. two)"],
        ].map(([term, value]) => (
          <div key={term} className="bg-white p-4">
            <dt className="font-mono text-[0.68rem] uppercase tracking-wider text-ink-3">{term}</dt>
            <dd className="mt-1 font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function StepReading() {
  return (
    <div className="space-y-6">
      <p className="text-lg leading-relaxed text-ink-2">
        After upload, a chain of workers takes over. Each one does one job and hands off to the next. This is the real
        timeline of the run.
      </p>
      <ol className="relative space-y-1 border-l-2 border-line pl-6">
        {PIPELINE.map((item, index) => (
          <li key={item.stage} className="relative py-3 animate-rise" style={{ animationDelay: `${index * 120}ms` }}>
            <span className="absolute -left-[33px] top-4 grid size-4 place-items-center rounded-full border-2 border-paper bg-success" />
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold text-ink">{item.stage}</p>
              <span className="font-mono text-sm text-brand">{item.at}</span>
            </div>
            <p className="text-sm text-ink-3">{item.detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function StepRequirements() {
  return (
    <div className="space-y-6">
      <p className="text-lg leading-relaxed text-ink-2">
        TAI pulled <strong className="text-ink">19 requirements</strong> out of the tender and checked each one against
        the company profile. Here are eight of them.
      </p>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {REQUIREMENTS.map((req, index) => (
          <li
            key={req.text}
            className={cn("flex gap-3 p-4 animate-rise", req.status === "block" && "bg-danger-soft/60")}
            style={{ animationDelay: `${index * 70}ms` }}
          >
            <StatusIcon status={req.status} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-ink">{req.text}</p>
                <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.62rem] uppercase text-ink-3">
                  {req.category}
                </span>
              </div>
              <p className="mt-1 text-sm text-ink-3">{req.finding}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StepVerdict() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-6 rounded-2xl bg-ink p-7 text-paper sm:flex-row sm:items-center">
        <span className="w-fit rounded-xl bg-danger px-5 py-3 font-display text-3xl font-bold text-white">NO-GO</span>
        <div>
          <p className="font-display text-2xl font-semibold">Do not bid on this one.</p>
          <p className="mt-1 text-paper/70">
            One mandatory requirement is blocking: the supplier must be registered in Tunisia, and Atlas Voyages Pro is
            registered in Morocco.
          </p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { value: "5", label: "requirements met", tone: "text-success" },
          { value: "1", label: "blocking", tone: "text-danger" },
          { value: "13", label: "to review by a person", tone: "text-warn" },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-line bg-white p-5">
            <p className={cn("font-display text-4xl font-bold", item.tone)}>{item.value}</p>
            <p className="mt-1 text-sm text-ink-3">{item.label}</p>
          </div>
        ))}
      </div>
      <p className="text-sm leading-relaxed text-ink-3">
        &ldquo;To review&rdquo; means the tender asks for something the profile does not mention (a bid security, a
        specific form). TAI flags it instead of guessing.
      </p>
    </div>
  );
}

function StepAsk() {
  const [active, setActive] = useState(0);
  const answer = ANSWERS[active];
  return (
    <div className="space-y-5">
      <p className="text-lg leading-relaxed text-ink-2">
        Questions are asked in English about a French tender. Pick one to see the answer and the passage it comes from.
      </p>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Example questions">
        {ANSWERS.map((item, index) => (
          <button
            key={item.q}
            type="button"
            role="tab"
            aria-selected={active === index}
            onClick={() => setActive(index)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
              active === index ? "border-ink bg-ink text-paper" : "border-line bg-white text-ink-2 hover:border-ink/30",
            )}
          >
            {item.q}
          </button>
        ))}
      </div>
      <div key={answer.q} className="space-y-3 rounded-2xl border border-line bg-white p-5 animate-in fade-in slide-in-from-bottom-1">
        <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-sm text-paper">{answer.q}</div>
        <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-brand-softer px-4 py-3 text-sm text-ink">{answer.a}</div>
        <figure className="rounded-xl border border-line bg-paper p-4">
          <figcaption className="mb-2 inline-flex items-center gap-1.5 font-mono text-[0.68rem] uppercase tracking-wider text-ink-3">
            <Quote className="size-3" /> Source · {answer.source}
          </figcaption>
          <blockquote className="text-sm leading-relaxed text-ink-2">
            <span className="marker">{answer.quote}</span>
          </blockquote>
        </figure>
      </div>
    </div>
  );
}

function StepNext() {
  return (
    <div className="space-y-6">
      <p className="text-lg leading-relaxed text-ink-2">
        That was a snapshot. The live app is the same product: open the demo workspace to click through this tender
        yourself, ask your own questions and draft a response, or create a workspace for your company.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <DemoButton label="Open the live demo" />
        <Link
          href="/register"
          className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong bg-white px-5 text-[0.95rem] font-medium text-ink transition-colors hover:border-ink/30"
        >
          Create my workspace
        </Link>
      </div>
    </div>
  );
}

const PANELS = [StepTender, StepReading, StepRequirements, StepVerdict, StepAsk, StepNext];

export function DemoTour() {
  const [index, setIndex] = useState(0);
  const last = STEPS.length - 1;
  const go = useCallback((next: number) => setIndex(Math.max(0, Math.min(last, next))), [last]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && ["INPUT", "TEXTAREA"].includes(event.target.tagName)) return;
      if (event.key === "ArrowRight") go(index + 1);
      if (event.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, go]);

  const Panel = PANELS[index];
  const step = STEPS[index];

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      <nav aria-label="Tour steps" className="lg:sticky lg:top-24 lg:self-start">
        <ol className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
          {STEPS.map(({ id, title, icon: Icon }, stepIndex) => (
            <li key={id} className="shrink-0">
              <button
                type="button"
                onClick={() => go(stepIndex)}
                aria-current={stepIndex === index ? "step" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                  stepIndex === index ? "bg-white font-semibold text-ink shadow-card" : "text-ink-3 hover:text-ink",
                )}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-lg font-mono text-xs",
                    stepIndex < index && "bg-success-soft text-success",
                    stepIndex === index && "bg-highlight text-ink",
                    stepIndex > index && "bg-muted text-ink-3",
                  )}
                >
                  {stepIndex < index ? <CircleCheck className="size-3.5" /> : <Icon className="size-3.5" />}
                </span>
                {title}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section aria-live="polite" className="min-w-0">
        <div className="mb-2 h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${((index + 1) / STEPS.length) * 100}%` }} />
        </div>
        <p className="mb-6 font-mono text-xs text-ink-3">
          Step {index + 1} of {STEPS.length}
        </p>
        <div key={step.id} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
          <h2 className="mb-5 font-display text-3xl font-bold text-ink sm:text-4xl">{step.title}</h2>
          <Panel />
        </div>
        <div className="mt-10 flex items-center justify-between border-t border-line pt-6">
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink disabled:invisible"
          >
            <ArrowLeft className="size-4" /> Back
          </button>
          {index < last && (
            <button
              type="button"
              onClick={() => go(index + 1)}
              className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-ink/90"
            >
              Next: {STEPS[index + 1].title} <ArrowRight className="size-4" />
            </button>
          )}
        </div>
        <p className="mt-3 hidden text-right font-mono text-[0.68rem] text-ink-3 sm:block">Tip: use ← → to move</p>
      </section>
    </div>
  );
}
