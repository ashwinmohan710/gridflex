"""One battery, one day, 24 hourly prices: how to run it and what it earns."""

from dataclasses import dataclass

from ortools.linear_solver import pywraplp

HOURS = 24
CHARGE, IDLE, SELL = 1, 0, -1


@dataclass(frozen=True)
class Battery:
    power: float = 100.0  # MW in or out
    hours: float = 2.0  # hours of output when full
    efficiency: float = 0.85  # share of bought energy that can be sold again

    @property
    def capacity(self) -> float:
        return self.power * self.hours


def run(plan: list[int], prices: list[float], battery: Battery) -> dict:
    """Follow an hour by hour plan. The battery starts empty and ignores what it cannot do."""
    stored, sold, money = 0.0, 0.0, 0.0
    charge, sell, level = [], [], []
    for action, price in zip(plan, prices, strict=True):
        bought = out = 0.0
        if action == CHARGE:
            bought = min(battery.power, (battery.capacity - stored) / battery.efficiency)
            stored += bought * battery.efficiency
        elif action == SELL:
            # One full discharge a day is the wear limit.
            out = min(battery.power, stored, battery.capacity - sold)
            stored -= out
            sold += out
        money += price * (out - bought)
        charge.append(bought)
        sell.append(out)
        level.append(stored)
    return {"money": money, "charge": charge, "sell": sell, "level": level}


def best(prices: list[float], battery: Battery) -> dict:
    """The most this battery could have earned knowing all 24 prices in advance."""
    solver = pywraplp.Solver.CreateSolver("SCIP")
    power, capacity = battery.power, battery.capacity
    charge = [solver.NumVar(0, power, f"c{h}") for h in range(HOURS)]
    sell = [solver.NumVar(0, power, f"d{h}") for h in range(HOURS)]
    level = [solver.NumVar(0, capacity, f"s{h}") for h in range(HOURS)]
    charging = [solver.BoolVar(f"b{h}") for h in range(HOURS)]
    for h in range(HOURS):
        before = level[h - 1] if h else 0
        solver.Add(level[h] == before + battery.efficiency * charge[h] - sell[h])
        # Never both at once, even when prices go negative.
        solver.Add(charge[h] <= power * charging[h])
        solver.Add(sell[h] <= power * (1 - charging[h]))
    solver.Add(sum(sell) <= capacity)
    solver.Maximize(sum(prices[h] * (sell[h] - charge[h]) for h in range(HOURS)))
    if solver.Solve() != pywraplp.Solver.OPTIMAL:
        raise RuntimeError("no optimal plan")
    c = [v.solution_value() for v in charge]
    d = [v.solution_value() for v in sell]
    return {
        "money": solver.Objective().Value(),
        "charge": c,
        "sell": d,
        "level": [v.solution_value() for v in level],
        "plan": [CHARGE if c[h] > 1e-6 else SELL if d[h] > 1e-6 else IDLE for h in range(HOURS)],
    }


def fixed_plan() -> list[int]:
    """Buy in the small hours, sell in the early evening, every day."""
    return [CHARGE if h in (2, 3, 4) else SELL if h in (18, 19) else IDLE for h in range(HOURS)]
