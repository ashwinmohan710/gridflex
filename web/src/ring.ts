export type Result = { money: number; charge: number[]; sell: number[]; level: number[]; plan?: number[] };
export type Outcome = { you: Result; same_hours: number; yesterday_plan: number | null; best: Result | null };

export function dollars(value: number): string {
  const sign = value < -0.5 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(value)).toLocaleString("en-US")}`;
}

/** Hour ending 1 to 24, shown as the time the hour starts. */
export function hourName(index: number): string {
  return `${((index + 11) % 12) + 1} ${index < 12 ? "am" : "pm"}`;
}

/** Cheap hours are teal, dear ones red, and hours that pay you to take power are blue. */
export function priceColour(price: number, prices: number[]): string {
  if (price < 0) return "#3a66d6";
  const low = Math.max(0, Math.min(...prices));
  const high = Math.max(...prices);
  const t = high > low ? (price - low) / (high - low) : 0;
  const stops = [[43, 150, 132], [232, 205, 112], [232, 122, 45], [186, 38, 48]];
  const at = Math.min(t, 0.999) * (stops.length - 1);
  const i = Math.floor(at);
  return `rgb(${stops[i].map((v, c) => Math.round(v + (stops[i + 1][c] - v) * (at - i))).join(",")})`;
}

/** An SVG path for one of 24 slices of a ring, midnight at the top. */
export function slice(index: number, inner: number, outer: number): string {
  const gap = 0.008;
  const from = (index / 24) * 2 * Math.PI - Math.PI / 2 + gap;
  const to = ((index + 1) / 24) * 2 * Math.PI - Math.PI / 2 - gap;
  const p = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return `M${p(outer, from)}A${outer} ${outer} 0 0 1 ${p(outer, to)}L${p(inner, to)}A${inner} ${inner} 0 0 0 ${p(inner, from)}Z`;
}
