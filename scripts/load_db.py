"""Load prices and backtest results into PostgreSQL for reporting.

DATABASE_URL=postgresql://postgres:postgres@localhost:5432/gridflex python -m scripts.load_db
"""

import csv
import gzip
import os

import psycopg

from gridflex.prices import ROOT


def load(url: str) -> None:
    with psycopg.connect(url, client_encoding="utf8") as db:
        db.execute((ROOT / "sql" / "schema.sql").read_text())
        db.execute("truncate prices, backtest")
        for name, path, opener in (
            ("prices", ROOT / "data" / "prices.csv.gz", gzip.open),
            ("backtest", ROOT / "data" / "backtest.csv", open),
        ):
            with opener(path, "rt") as handle, db.cursor().copy(f"copy {name} from stdin") as copy:
                rows = csv.reader(handle)
                next(rows)
                for row in rows:
                    copy.write_row(row)


if __name__ == "__main__":
    load(os.environ.get("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/gridflex"))
    print("loaded")
