"""Run three ways of operating the battery over every day since 2020.

python -m scripts.backtest
"""

from gridflex.battery import Battery, best, fixed_plan, run
from gridflex.prices import ROOT, day, table


def main():
    battery, rows, previous = Battery(), [], None
    for date in table().index:
        prices = day(date)
        plan = best(prices, battery)
        if previous:
            rows.append(
                (
                    date,
                    round(run(fixed_plan(), prices, battery)["money"], 2),
                    # Plan on yesterday's prices, get paid today's.
                    round(run(previous, prices, battery)["money"], 2),
                    round(plan["money"], 2),
                )
            )
        previous = plan["plan"]
    lines = ["date,same_hours,yesterday_plan,hindsight_best"] + [",".join(map(str, r)) for r in rows]
    (ROOT / "data" / "backtest.csv").write_text("\n".join(lines) + "\n")
    print(len(rows), "days")


if __name__ == "__main__":
    main()
