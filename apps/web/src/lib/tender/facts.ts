// Display labels for the key facts the API extracts. The API stores stable slugs ("tunisia",
// "it_services", "fr", "1200000 DT"); these turn them into what a bid manager expects to read.

const COUNTRIES: Record<string, string> = {
  tunisia: "Tunisia",
  morocco: "Morocco",
  algeria: "Algeria",
  france: "France",
  senegal: "Senegal",
  canada: "Canada",
  ivory_coast: "Côte d’Ivoire",
  cameroon: "Cameroon",
};

const CATEGORIES: Record<string, string> = {
  travel: "Travel services",
  construction: "Construction and works",
  it_services: "IT services",
  consulting: "Consulting",
  logistics: "Transport and logistics",
  health: "Health",
  education: "Education",
  general: "General",
};

const LANGUAGES: Record<string, string> = { fr: "French", en: "English", ar: "Arabic" };

function humanize(slug: string): string {
  const text = slug.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "2022-06-06" -> "Jun 6, 2022", read as a calendar day so no time zone can shift it. */
export function formatCalendarDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const day = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return day.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

/** "1200000 DT" -> "1,200,000 TND". */
function formatBudget(value: string): string {
  const match = /^(\d+(?:\.\d+)?)\s+([A-Z]{2,3})$/.exec(value.trim());
  if (!match) return value;
  const currency = match[2] === "DT" ? "TND" : match[2];
  return `${Number(match[1]).toLocaleString("en-US")} ${currency}`;
}

export type FactKey = "submission_date" | "budget" | "country" | "category" | "language";

export function formatFact(key: FactKey, value: string): string {
  switch (key) {
    case "submission_date":
      return formatCalendarDay(value);
    case "budget":
      return formatBudget(value);
    case "country":
      return COUNTRIES[value] ?? humanize(value);
    case "category":
      return CATEGORIES[value] ?? humanize(value);
    case "language":
      return LANGUAGES[value] ?? value.toUpperCase();
  }
}
