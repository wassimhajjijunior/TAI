/** Only same-site paths are allowed after login, so ?next= cannot send users to another site. */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}

/** Supabase Auth messages, rewritten for people. */
export function friendlyAuthError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("invalid login credentials")) return "That email and password do not match. Check them and try again.";
  if (text.includes("email not confirmed")) return "Confirm your email first: we sent you a link when you signed up.";
  if (text.includes("user already registered")) return "An account with this email already exists. Log in instead.";
  if (text.includes("password should be at least")) return "Use at least 8 characters for your password.";
  if (text.includes("rate limit") || text.includes("too many")) return "Too many attempts. Wait a minute and try again.";
  if (text.includes("failed to fetch") || text.includes("network")) return "Cannot reach the sign-in service. Check that it is running.";
  return message;
}
