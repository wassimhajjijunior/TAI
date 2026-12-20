"use client";

import { useCallback, useEffect, useState } from "react";
import { getTender, getTenders } from "@/lib/api/tenders";
import { isProcessing } from "@/lib/api/normalize";
import type { Tender } from "@/types";

const POLL_MS = 3000;

/** Loads one tender and keeps it fresh while the pipeline is still working on it. */
export function useTender(id: string) {
  const [tender, setTender] = useState<Tender | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setTender(await getTender(id));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to load tender"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const processing = tender ? isProcessing(tender) : false;
  useEffect(() => {
    if (!processing) return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [processing, refresh]);

  return { tender, error, loading, processing, refresh };
}

/** Loads all tenders and keeps polling while any of them is still processing. */
export function useTenders() {
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setTenders((await getTenders()).items);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to load tenders"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const anyProcessing = tenders.some(isProcessing);
  useEffect(() => {
    if (!anyProcessing) return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [anyProcessing, refresh]);

  return { tenders, setTenders, error, loading, refresh };
}
