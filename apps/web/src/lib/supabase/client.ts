import { createClient } from "@supabase/supabase-js";

// Next.js inlines NEXT_PUBLIC_* values into the browser bundle only when they are written out
// literally (process.env.NEXT_PUBLIC_X). A dynamic lookup such as process.env[name] stays
// undefined in the browser, which silently pointed every sign-in at the fallback URL.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://localhost:8000";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "replace-with-local-anon-key";

export const supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
