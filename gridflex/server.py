import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from gridflex.battery import CHARGE, HOURS, IDLE, SELL, Battery, best, fixed_plan, run
from gridflex.prices import ROOT, before, day, table

app = FastAPI(title="GridFlex")

FEATURED = [
    {"date": "2023-08-25", "name": "Summer heat"},
    {"date": "2021-02-15", "name": "Winter storm Uri"},
    {"date": "2026-03-17", "name": "Prices below zero"},
    {"date": "2024-10-15", "name": "An ordinary Tuesday"},
]


class Settings(BaseModel):
    power: float = Field(100, ge=10, le=500)
    hours: float = Field(2, ge=1, le=8)
    efficiency: float = Field(0.85, ge=0.6, le=1)

    def battery(self) -> Battery:
        return Battery(self.power, self.hours, self.efficiency)


class Play(Settings):
    date: str
    plan: list[int] = Field(min_length=HOURS, max_length=HOURS)
    reveal: bool = False


def _known(date: str) -> str:
    if date not in table().index:
        raise HTTPException(404, "no prices for that day")
    return date


@app.get("/api/days")
def days() -> dict:
    index = table().index
    return {"featured": FEATURED, "first": index[0], "last": index[-1]}


@app.get("/api/day/{date}")
def one_day(date: str) -> dict:
    return {"date": _known(date), "prices": day(date)}


@app.post("/api/play")
def play(request: Play) -> dict:
    if any(a not in (CHARGE, IDLE, SELL) for a in request.plan):
        raise HTTPException(422, "each hour is 1, 0 or -1")
    prices, battery = day(_known(request.date)), request.battery()
    out = {
        "you": run(request.plan, prices, battery),
        "same_hours": run(fixed_plan(), prices, battery)["money"],
    }
    yesterday = before(request.date)
    out["yesterday_plan"] = (
        run(best(day(yesterday), battery)["plan"], prices, battery)["money"] if yesterday else None
    )
    # The answer is only sent once asked for.
    out["best"] = best(prices, battery) if request.reveal else None
    return out


@app.get("/api/backtest")
def backtest() -> list[dict]:
    frame = pd.read_csv(ROOT / "data" / "backtest.csv")
    frame["year"] = frame.date.str[:4]
    totals = frame.groupby("year")[["same_hours", "yesterday_plan", "hindsight_best"]].sum().round()
    return totals.reset_index().to_dict("records")


WEB = ROOT / "web" / "dist"
if WEB.exists():
    app.mount("/", StaticFiles(directory=WEB, html=True))
