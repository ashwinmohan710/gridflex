import { useRef } from "react";
import { dollars, hourName, priceColour, slice, type Result } from "./ring.ts";

type Props = {
  prices: number[];
  plan: number[];
  best: Result | null;
  now: number | null; // the hour being played, or null when not playing
  level: number; // 0 to 1
  money: number;
  onPaint: (hour: number) => void;
  onStart: (hour: number) => void;
};

const NAMES: Record<number, string> = { 1: "charging", 0: "idle", [-1]: "selling" };

export function Ring({ prices, plan, best, now, level, money, onPaint, onStart }: Props) {
  const painting = useRef(false);
  const hourAt = (x: number, y: number) => {
    const found = document.elementFromPoint(x, y)?.getAttribute("data-hour");
    return found == null ? null : Number(found);
  };
  const at = (index: number, radius: number) => {
    const a = ((index + 0.5) / 24) * 2 * Math.PI - Math.PI / 2;
    return [radius * Math.cos(a), radius * Math.sin(a)];
  };
  return (
    <svg
      viewBox="-300 -300 600 600"
      className="ring"
      onPointerDown={(e) => {
        const hour = hourAt(e.clientX, e.clientY);
        if (hour === null) return;
        painting.current = true;
        onStart(hour);
      }}
      onPointerMove={(e) => {
        const hour = painting.current ? hourAt(e.clientX, e.clientY) : null;
        if (hour !== null) onPaint(hour);
      }}
      onPointerUp={() => (painting.current = false)}
      onPointerLeave={() => (painting.current = false)}
    >
      {prices.map((price, h) => {
        const [tx, ty] = at(h, 268);
        const [ix, iy] = at(h, 188);
        return (
          <g key={h} className={now === h ? "hour now" : "hour"}>
            <path d={slice(h, 155, 240)} fill={priceColour(price, prices)} />
            {plan[h] !== 0 && <path d={slice(h, 122, 151)} className={plan[h] === 1 ? "buy" : "sell"} />}
            {plan[h] === 0 && <path d={slice(h, 122, 151)} className="empty" />}
            {best && <path d={slice(h, 244, 252)} className={best.plan?.[h] === 1 ? "buy" : best.plan?.[h] === -1 ? "sell" : "empty"} />}
            <text x={tx} y={ty} className="price">{dollars(price)}</text>
            <text x={ix} y={iy} className="mark">{plan[h] === 1 ? "+" : plan[h] === -1 ? "\u2212" : ""}</text>
            <path d={slice(h, 122, 240)} className="hit" data-hour={h} tabIndex={0} role="button" aria-label={`${hourName(h)}, ${Math.round(price)} dollars, ${NAMES[plan[h]]}`}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onStart(h))} />
          </g>
        );
      })}
      {["12 am", "6 am", "12 pm", "6 pm"].map((label, i) => {
        const a = (i / 4) * 2 * Math.PI - Math.PI / 2;
        return <text key={label} x={212 * Math.cos(a)} y={212 * Math.sin(a)} className="clock">{label}</text>;
      })}
      <g className="cell">
        <rect x="-14" y="-92" width="28" height="10" rx="3" />
        <rect x="-44" y="-82" width="88" height="124" rx="12" className="case" />
        <rect x="-37" y={35 - 110 * level} width="74" height={110 * level} rx="7" className="fill" />
        <text y="-18">{Math.round(level * 100)}%</text>
      </g>
      <text y="76" className="money">{dollars(money)}</text>
      <text y="96" className="caption">{now === null ? "your day" : hourName(now)}</text>
    </svg>
  );
}
