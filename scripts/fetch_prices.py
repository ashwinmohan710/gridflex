"""Download ERCOT's yearly day-ahead prices and keep the North load zone (Dallas and Fort Worth).

    python -m scripts.fetch_prices

Source: ERCOT "Historical DAM Load Zone and Hub Prices", report type 13060.
"""

import io
import json
import zipfile
from pathlib import Path
from urllib.request import Request, urlopen

import openpyxl
import pandas as pd

LIST = "https://www.ercot.com/misapp/servlets/IceDocListJsonWS?reportTypeId=13060"
FILE = "https://www.ercot.com/misdownload/servlets/mirDownload?doclookupId="
ZONE = "LZ_NORTH"
YEARS = range(2020, 2027)  # earlier files use another layout
OUT = Path(__file__).resolve().parent.parent / "data" / "prices.csv.gz"


def get(url: str) -> bytes:
    return urlopen(Request(url, headers={"user-agent": "Mozilla/5.0 gridflex"}), timeout=120).read()


def rows_of(workbook: bytes):
    book = openpyxl.load_workbook(io.BytesIO(workbook), read_only=True)
    for sheet in book.worksheets:
        for row in sheet.iter_rows(min_row=2, values_only=True):
            date, hour, repeated, point, price = row[:5]
            # The repeated hour appears once a year when clocks fall back. Keep the first.
            if point == ZONE and repeated == "N":
                month, day, year = str(date).split("/")
                yield f"{year}-{month}-{day}", int(str(hour).split(":")[0]), float(price)


def main():
    documents = [d["Document"] for d in json.loads(get(LIST))["ListDocsByRptTypeRes"]["DocumentList"]]
    rows = []
    for year in YEARS:
        document = next(d for d in documents if d["FriendlyName"] == f"DAMLZHBSPP_{year}")
        archive = zipfile.ZipFile(io.BytesIO(get(FILE + document["DocID"])))
        rows += rows_of(archive.read(archive.namelist()[0]))
        print(year, len(rows), flush=True)
    frame = pd.DataFrame(rows, columns=["date", "hour", "price"]).sort_values(["date", "hour"])
    frame.to_csv(OUT, index=False)
    print(frame.date.min(), frame.date.max(), len(frame))


if __name__ == "__main__":
    main()
