"use client";

import { CircleCheck, CircleX, FileText, Quote, ScanText, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Clauses from the real demo tender (UNDP Tunisia, ITB 01/2022), shown in the order the AI marks them. */
type ClauseStatus = "ok" | "review" | "block";

const CLAUSES: { text: string; label: string; status: ClauseStatus }[] = [
  { text: "Date limite de dépôt des offres — Le lundi 6 juin 2022 à 11h59", label: "Deadline: 6 June 2022", status: "ok" },
  { text: "Durée de validité de l’offre — 90 days", label: "Offer valid 90 days", status: "ok" },
  { text: "Garantie de soumission — Required in the amount of 3000 TND", label: "Bid security: to review", status: "review" },
  { text: "Le prestataire doit être accrédité auprès de l’IATA", label: "IATA accreditation: held", status: "ok" },
  { text: "Le prestataire doit être enregistré auprès des autorités compétentes en Tunisie", label: "Registered in Tunisia: no", status: "block" },
];

const FILLER = [86, 72, 94, 64, 80, 90, 58];
const STEP_MS = 1150;
const FINAL_STEP = CLAUSES.length + 1;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

export function TenderScan() {
  const reduced = usePrefersReducedMotion();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (reduced) {
      setStep(FINAL_STEP);
      return;
    }
    const timer = window.setInterval(() => {
      setStep((current) => (current >= FINAL_STEP + 3 ? 0 : current + 1));
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [reduced]);

  const verdictShown = step >= FINAL_STEP;

  return (
    <div className="relative mx-auto mb-44 w-full max-w-[540px] sm:mb-36" aria-label="Animated example: TAI reading a tender">
      {/* The tender page */}
      <div className="relative overflow-hidden rounded-2xl border border-line bg-white p-6 pb-16 shadow-lift">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-brand-soft text-brand">
              <FileText className="size-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">ITB 01/2022 · Services de voyages</p>
              <p className="font-mono text-[0.68rem] text-ink-3">UNDP Tunisia · 48 pages · French</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-softer px-2.5 py-1 font-mono text-[0.65rem] text-brand">
            <ScanText className="size-3" />
            {verdictShown ? "read" : "reading"}
          </span>
        </div>

        <div className="relative space-y-2.5">
          {!verdictShown && !reduced && (
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-highlight/0 via-highlight/25 to-highlight/0 animate-scan"
              style={{ "--scan-distance": "250px" } as React.CSSProperties}
              aria-hidden="true"
            />
          )}
          {CLAUSES.map((clause, index) => (
            <div key={clause.label} className="space-y-2">
              <div className="h-2 rounded-full bg-muted" style={{ width: `${FILLER[index]}%` }} />
              <p
                className={cn(
                  "w-fit rounded-[3px] px-1 text-[0.8rem] leading-relaxed text-ink-2 transition-[background-color,color] duration-500",
                  step > index && (clause.status === "block" ? "bg-danger-soft text-danger-strong" : "bg-highlight text-ink"),
                )}
              >
                {clause.text}
              </p>
            </div>
          ))}
          <div className="h-2 w-2/3 rounded-full bg-muted" />
        </div>
      </div>

      {/* The verdict card */}
      <div
        className={cn(
          "absolute right-2 top-[calc(100%-3rem)] w-[270px] rounded-2xl border border-line bg-white p-4 shadow-lift transition-all duration-500 sm:-right-8",
          step > 0 ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
        )}
      >
        <p className="mb-2 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-ink-3">What TAI marked</p>
        <ul className="space-y-1.5">
          {CLAUSES.map((clause, index) => (
            <li
              key={clause.label}
              className={cn(
                "flex items-center gap-2 text-xs transition-opacity duration-300",
                step > index ? "opacity-100" : "opacity-0",
              )}
            >
              {clause.status === "ok" && <CircleCheck className="size-3.5 shrink-0 text-success" />}
              {clause.status === "review" && <TriangleAlert className="size-3.5 shrink-0 text-warn" />}
              {clause.status === "block" && <CircleX className="size-3.5 shrink-0 text-danger" />}
              <span className={clause.status === "block" ? "font-semibold text-danger-strong" : "text-ink-2"}>{clause.label}</span>
            </li>
          ))}
        </ul>
        <div
          className={cn(
            "mt-3 flex items-center justify-between rounded-xl px-3 py-2 transition-all duration-500",
            verdictShown ? "bg-danger text-white" : "bg-muted text-ink-3",
          )}
        >
          <span className="font-display text-base font-bold">{verdictShown ? "NO-GO" : "Checking…"}</span>
          <span className="text-[0.68rem] leading-tight opacity-90">
            {verdictShown ? "Blocking: Tunisian registration" : `${Math.min(step, CLAUSES.length)}/${CLAUSES.length}`}
          </span>
        </div>
      </div>

      {/* A cited answer */}
      <div
        className={cn(
          "absolute -left-8 top-[calc(100%+1.5rem)] hidden w-[230px] rounded-2xl border border-line bg-ink p-3.5 text-paper shadow-lift transition-all duration-500 sm:block",
          step >= 2 ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
        )}
      >
        <p className="text-[0.7rem] text-paper/60">“When is the submission deadline?”</p>
        <p className="mt-1.5 text-sm font-medium">Monday 6 June 2022, 11:59 EST</p>
        <p className="mt-2 inline-flex items-center gap-1 rounded-sm bg-highlight/15 px-1.5 py-0.5 font-mono text-[0.62rem] text-highlight">
          <Quote className="size-2.5" />
          source · data sheet, item 14
        </p>
      </div>
    </div>
  );
}
