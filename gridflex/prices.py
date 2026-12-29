from functools import lru_cache
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent


@lru_cache(maxsize=1)
def table() -> pd.DataFrame:
    """One row per day, columns 1 to 24 (hour ending). Days with a missing hour are dropped."""
    frame = pd.read_csv(ROOT / "data" / "prices.csv.gz")
    return frame.pivot(index="date", columns="hour", values="price").dropna()


def day(date: str) -> list[float]:
    return [round(float(p), 2) for p in table().loc[date]]


def before(date: str) -> str | None:
    days = table().index
    at = days.get_loc(date)
    return days[at - 1] if at else None
