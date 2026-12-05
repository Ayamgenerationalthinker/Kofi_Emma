/**
 * Reads a theme colour (see src/theme.css) as a CSS colour string, for places
 * that need a literal value instead of a class — chart libraries and SVG
 * attributes. Falls back to the graphite defaults when no DOM is available.
 */
const FALLBACK: Record<string, string> = {
  parchment: "240 239 235",
  "charcoal-900": "24 25 28",
  "charcoal-700": "44 45 50",
  "charcoal-600": "62 64 70",
  "gold-500": "226 179 74",
  success: "111 175 123",
  line: "255 255 255",
};

export function themeColor(name: string, alpha = 1): string {
  let triplet = "";
  if (typeof document !== "undefined") {
    triplet = getComputedStyle(document.documentElement).getPropertyValue(`--c-${name}`).trim();
  }
  if (!triplet) triplet = FALLBACK[name] ?? "128 128 128";
  return `rgb(${triplet} / ${alpha})`;
}
