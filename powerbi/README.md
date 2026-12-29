# Power BI report

The report file itself is not in this repository: it has to be put together in Power BI Desktop (Windows). The data it needs is ready.

1. Start PostgreSQL and load it: `docker compose up -d db` then `python -m scripts.load_db`.
2. Open `gridflex.pbids`. Power BI asks for the login (`postgres` / `postgres` with the compose file).
3. Load the views `monthly_revenue`, `price_by_hour` and `best_days`.

Suggested pages:

| Page | Visual | Fields |
| --- | --- | --- |
| Revenue | Clustered columns by month | `same_hours`, `yesterday_plan`, `hindsight_best` |
| Revenue | Card | average of `share_of_best` |
| Prices | Matrix heat map | rows `hour`, columns `month`, values `average_price`, sliced by `year` |
| Big days | Table | `best_days` filtered to `rank_in_year` 10 or less |
