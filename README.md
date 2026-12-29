# GridFlex

Run a grid battery on real Texas electricity prices and try to beat the optimizer.

![A 24 hour ring colored by price with a charging plan drawn on it and a battery in the middle](docs/ring.png)

Drag around the ring to choose the hours to charge and to sell. Press Play to watch the battery fill and the money come in, then reveal the best plan. Pick a summer heat wave, the 2021 winter storm, a day with prices below zero, or any date since 2020. Sliders change the size of the battery and how much energy it loses.

## Over every day since 2020

For a 100 MW, 2 hour battery that gets back 85% of what it buys:

| Way of running it | Share of the best possible |
| --- | --- |
| Buy 2 to 5 am and sell 6 to 8 pm, every day | 58% |
| Optimize on yesterday's prices, use that plan today | 83% |
| Optimize knowing today's prices (not available in real life) | 100% |

A few extreme days carry much of the money, so one year can look nothing like the next.

## What the numbers leave out

Energy bought and sold at ERCOT day-ahead prices for the North load zone, and nothing else. No ancillary services, fees, grid charges, battery wear or effect of the battery on prices. The battery starts each day empty and discharges at most once a day. These are not the earnings of any real battery.

## How it works

- `gridflex/battery.py` solves each day as a small mixed integer program with OR-Tools.
- `gridflex/server.py` (FastAPI) scores your plan and only sends the best one when you ask.
- `sql/schema.sql` loads prices and results into PostgreSQL with views for reporting.
- `powerbi/` holds the connection file and the layout for a Power BI report.

## Run it

    python -m venv .venv && . .venv/bin/activate
    pip install -r requirements.txt
    (cd web && npm install && npm run build)
    uvicorn gridflex.server:app

Open http://127.0.0.1:8000.

## Reporting database

    docker compose up -d db
    python -m scripts.load_db

## Refresh the data

    python -m scripts.fetch_prices
    python -m scripts.backtest

Prices come from ERCOT's [Historical DAM Load Zone and Hub Prices](https://www.ercot.com/mp/data-products/data-product-details?id=NP4-180-ER). The copy here runs through December 26, 2026.

## Tests

    pip install -r requirements-dev.txt
    pytest && ruff check .
    (cd web && npm test)

The database test runs when `DATABASE_URL` is set.
