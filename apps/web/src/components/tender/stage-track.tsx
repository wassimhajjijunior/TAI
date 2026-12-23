import { STAGE_DESCRIPTIONS, TENDER_STAGES } from "@/lib/api/normalize";
import { cn } from "@/lib/utils";
import type { TenderStatus } from "@/types";

/** The analysis stages a tender moves through before its verdict is ready. */
const TRACK: TenderStatus[] = ["reading", "indexing", "qualifying", "qualified"];

/** Compact live progress for a tender: one segment per stage, the current one pulsing. */
export function StageTrack({ status, className }: { status: TenderStatus; className?: string }) {
  const current = TENDER_STAGES.indexOf(status);
  const failed = status === "failed";
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex gap-1" role="progressbar" aria-label="Analysis progress" aria-valuetext={STAGE_DESCRIPTIONS[status] ?? status}>
        {TRACK.map((stage) => {
          const index = TENDER_STAGES.indexOf(stage);
          const done = !failed && current >= index && (stage === "qualified" || current > index);
          const active = !failed && current === index && stage !== "qualified";
          return (
            <span
              key={stage}
              className={cn(
                "h-1.5 flex-1 rounded-full bg-line transition-colors duration-500",
                done && "bg-success",
                active && "bg-highlight animate-blink",
                failed && "bg-danger/40",
              )}
            />
          );
        })}
      </div>
      <p className={cn("text-xs", failed ? "text-danger" : "text-ink-3")}>
        {failed ? "Analysis failed" : STAGE_DESCRIPTIONS[status] ?? status}
      </p>
    </div>
  );
}
