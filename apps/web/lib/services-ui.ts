import type { ServiceSlug } from "@fixxy/shared";

/** Presentation data for each service in the shared catalog. */
export const SERVICE_UI: Record<ServiceSlug, { short: string; code: string; callout: number }> = {
  brake: { short: "Brakes", code: "SV-BRK", callout: 1 },
  engine: { short: "Engine", code: "SV-ENG", callout: 2 },
  tire: { short: "Tires", code: "SV-TIR", callout: 3 },
  cooling: { short: "Cooling", code: "SV-COL", callout: 4 },
  battery: { short: "Battery", code: "SV-BAT", callout: 5 },
  steering: { short: "Steering", code: "SV-STR", callout: 6 },
};

/** First sentence of a description, for compact lists. */
export function firstSentence(text: string): string {
  const match = text.match(/^.*?[.!?](\s|$)/);
  return (match ? match[0] : text).trim();
}
