"use client";

import { ArrowRight, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { signInAsDemo } from "@/lib/auth/demo";
import { cn } from "@/lib/utils";

/** One click into the live app, signed in to the shared demo workspace. */
export function DemoButton({
  label = "Try the live app",
  variant = "default",
  className,
}: {
  label?: string;
  variant?: "default" | "highlight" | "outline";
  className?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setPending(true);
    setError(null);
    try {
      await signInAsDemo();
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo unavailable");
      setPending(false);
    }
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Button size="lg" variant={variant} onClick={handleClick} disabled={pending} className="group">
        {pending ? <LoaderCircle className="animate-spin" /> : null}
        {pending ? "Opening the demo workspace…" : label}
        {!pending && <ArrowRight className="transition-transform group-hover:translate-x-0.5" />}
      </Button>
      {error && (
        <p role="alert" className="max-w-xs text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
