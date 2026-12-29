import { useCallback, useEffect, useRef, useState } from "react";
import { Ring } from "./Ring.tsx";
import { dollars, type Outcome } from "./ring.ts";

type Days = { featured: { date: string; name: string }[]; first: string; last: string };
type Year = { year: string; same_hours: number; yesterday_plan: number; hindsight_best: number };
const EMPTY = Array<number>(24).fill(0);

async function call<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined);
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" });

export function App() {
  const [days, setDays] = useState<Days | null>(null);
  const [date, setDate] = useState("");
  const [prices, setPrices] = useState<number[] | null>(null);
  const [plan, setPlan] = useState<number[]>(EMPTY);
  const [brush, setBrush] = useState(1);
  const [settings, setSettings] = useState({ power: 100, hours: 2, efficiency: 0.85 });
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [reveal, setReveal] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [years, setYears] = useState<Year[]>([]);
  const [failed, setFailed] = useState(false);
  const painted = useRef(1);
  const fail = useCallback(() => setFailed(true), []);

  useEffect(() => {
    call<Days>("/api/days").then((d) => { setDays(d); setDate(d.featured[0].date); }).catch(fail);
    call<Year[]>("/api/backtest").then(setYears).catch(fail);
  }, [fail]);

  useEffect(() => {
    if (!date) return;
    let stale = false;
    setPrices(null);
    setOutcome(null);
    setPlan(EMPTY);
    setReveal(false);
    setNow(null);
    call<{ prices: number[] }>(`/api/day/${date}`).then((d) => !stale && setPrices(d.prices)).catch(fail);
    return () => void (stale = true);
  }, [date, fail]);

  useEffect(() => {
    if (!prices) return;
    let stale = false;
    call<Outcome>("/api/play", { date, plan, reveal, ...settings }).then((o) => !stale && setOutcome(o)).catch(fail);
    return () => void (stale = true);
  }, [prices, date, plan, reveal, settings, fail]);

  useEffect(() => {
    if (now === null) return;
    const timer = setTimeout(() => setNow(now >= 23 ? null : now + 1), 320);
    return () => clearTimeout(timer);
  }, [now]);

  const set = (hour: number, value: number) => {
    setNow(null);
    setPlan((p) => (p[hour] === value ? p : p.map((v, i) => (i === hour ? value : v))));
  };
  // Pressing an hour that already has the brush's action clears it, and a drag keeps doing that.
  const start = (hour: number) => {
    painted.current = plan[hour] === brush ? 0 : brush;
    set(hour, painted.current);
  };

  if (failed) return <p className="loading">The server did not answer. Reload to try again.</p>;
  if (!days || !prices) return <p className="loading">Fetching prices.</p>;

  const you = outcome?.you;
  const capacity = settings.power * settings.hours;
  const played = (values: number[]) => (now === null ? values : values.slice(0, now + 1));
  const money = you ? played(prices.map((p, h) => p * (you.sell[h] - you.charge[h]))).reduce((a, b) => a + b, 0) : 0;
  const level = you ? (you.level[now ?? 23] ?? 0) / capacity : 0;
  const top = Math.max(1, ...years.map((y) => y.hindsight_best));
  const rows = outcome && [
    ["You", outcome.you.money],
    ["Buy 2 to 5 am, sell 6 to 8 pm", outcome.same_hours],
    ["Plan made on yesterday's prices", outcome.yesterday_plan],
    ["Best possible, knowing the whole day", outcome.best?.money ?? null],
  ] as [string, number | null][];

  return (
    <main>
      <header>
        <h1>GridFlex</h1>
        <p>You run a big battery on the Texas grid for one day. Buy power when it is cheap, sell it when it is not, and see if you can beat the computer.</p>
      </header>

      <div className="days">
        {days.featured.map((d) => (
          <button key={d.date} className={d.date === date ? "on" : ""} onClick={() => setDate(d.date)}>{d.name}</button>
        ))}
        <input type="date" value={date} min={days.first} max={days.last} aria-label="Pick any day" onChange={(e) => e.target.value >= days.first && e.target.value <= days.last && setDate(e.target.value)} />
      </div>

      <section className="stage">
        <h2>{longDate(date)}</h2>
        <div className="brushes">
          <button className={brush === 1 ? "brush buy on" : "brush buy"} onClick={() => setBrush(1)}>+ Charge</button>
          <button className={brush === -1 ? "brush sell on" : "brush sell"} onClick={() => setBrush(-1)}>&minus; Sell</button>
          <button onClick={() => { setPlan(EMPTY); setReveal(false); setNow(null); }}>Clear</button>
        </div>
        <Ring prices={prices} plan={plan} best={reveal ? (outcome?.best ?? null) : null} now={now} level={level} money={money} onPaint={(h) => set(h, painted.current)} onStart={start} />
        <p className="hint">Drag around the ring to plan your hours. Numbers are dollars per megawatt-hour in North Texas.</p>
      </section>

      <aside>
        <div className="actions">
          <button className="primary" onClick={() => setNow(0)}>Play my day</button>
          <button onClick={() => setReveal(!reveal)}>{reveal ? "Hide the best plan" : "Show the best plan"}</button>
        </div>
        <table>
          <tbody>
            {rows && rows.map(([name, value]) => (
              <tr key={name} className={name === "You" ? "you" : ""}><th>{name}</th><td>{value === null ? (name.startsWith("Best") ? "hidden" : "no data") : dollars(value)}</td></tr>
            ))}
          </tbody>
        </table>
        {reveal && <p className="hint">The thin outer ring is the best plan.</p>}
        <fieldset>
          <legend>Your battery</legend>
          <label>Power <output>{settings.power} MW</output><input type="range" min="10" max="500" step="10" value={settings.power} onChange={(e) => setSettings({ ...settings, power: Number(e.target.value) })} /></label>
          <label>Full power for <output>{settings.hours} hours</output><input type="range" min="1" max="8" step="1" value={settings.hours} onChange={(e) => setSettings({ ...settings, hours: Number(e.target.value) })} /></label>
          <label>Energy you get back <output>{Math.round(settings.efficiency * 100)}%</output><input type="range" min="0.6" max="1" step="0.01" value={settings.efficiency} onChange={(e) => setSettings({ ...settings, efficiency: Number(e.target.value) })} /></label>
          <p className="hint">It starts each day empty and can empty itself once a day.</p>
        </fieldset>
      </aside>

      <section className="history">
        <h2>Every day since 2020, with the 100 MW, 2 hour battery</h2>
        <div className="legend"><i className="c" /> same hours daily <i className="b" /> yesterday's plan <i className="a" /> best possible</div>
        <div className="years">
          {years.map((y) => (
            <div key={y.year} title={`${y.year}: ${dollars(y.same_hours)}, ${dollars(y.yesterday_plan)}, ${dollars(y.hindsight_best)}`}>
              <div className="bars">
                <span className="c" style={{ height: `${(y.same_hours / top) * 100}%` }} />
                <span className="b" style={{ height: `${(y.yesterday_plan / top) * 100}%` }} />
                <span className="a" style={{ height: `${(y.hindsight_best / top) * 100}%` }} />
              </div>
              <b>{y.year}</b>
              <small>${(y.yesterday_plan / 1e6).toFixed(1)}M</small>
            </div>
          ))}
        </div>
        <p className="hint">Figures under each year are what yesterday's plan earned. Energy sales only, at day-ahead prices: no ancillary services, fees or battery wear. Prices from ERCOT.</p>
      </section>
    </main>
  );
}
