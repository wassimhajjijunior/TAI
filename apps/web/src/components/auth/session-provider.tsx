"use client";

import type { Session, User } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { supabaseClient } from "@/lib/supabase/client";

type SessionState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  /** True after an explicit sign-out, so the gate can say so instead of asking to log in again. */
  signedOut: boolean;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabaseClient.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) setSession(data.session);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    await supabaseClient.auth.signOut();
    setSignedOut(true);
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({ session, user: session?.user ?? null, loading, signedOut, signOut }),
    [session, loading, signedOut, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error("useSession must be used inside <SessionProvider>");
  }
  return value;
}

/** Client-side gate for the app. The API enforces access with a 401 on its own; this only routes the user. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading, signedOut } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading || session) return;
    router.replace(signedOut ? "/login?reason=signed-out" : `/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, session, signedOut, router, pathname]);

  if (loading || !session) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-4">
          <LogoMark className="size-10 animate-pulse" />
          <p className="text-sm text-ink-3">Opening your workspace…</p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
