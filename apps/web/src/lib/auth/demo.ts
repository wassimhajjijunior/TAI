import { supabaseClient } from "@/lib/supabase/client";

/**
 * The shared demo account (seeded by apps/api/scripts/seed_demo.py). Its password is public on
 * purpose: it only opens the demo workspace, which scripts/reset_demo.py can restore.
 */
export const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL || "demo@example.com";
export const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD || "tai-demo-2026";

export async function signInAsDemo(): Promise<void> {
  const { error } = await supabaseClient.auth.signInWithPassword({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });
  if (error) {
    throw new Error("The demo workspace is not available right now. Please create an account instead.");
  }
}
