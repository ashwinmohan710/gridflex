import os
import random

import pytest
from fastapi.testclient import TestClient

from gridflex.battery import CHARGE, IDLE, SELL, Battery, best, fixed_plan, run
from gridflex.server import app

client = TestClient(app)
BATTERY = Battery(power=100, hours=2, efficiency=0.8)


def test_you_cannot_sell_what_you_never_bought():
    assert run([SELL] * 24, [50.0] * 24, BATTERY)["money"] == 0


def test_losses_and_capacity_are_charged_for():
    out = run([CHARGE] * 3 + [SELL] * 3 + [IDLE] * 18, [10.0] * 3 + [100.0] * 21, BATTERY)
    # 250 MWh bought fills 200 MWh at 80% efficiency.
    assert sum(out["charge"]) == pytest.approx(250)
    assert out["money"] == pytest.approx(200 * 100 - 250 * 10)


def test_no_hand_drawn_plan_beats_the_optimiser():
    rng = random.Random(3)
    for _ in range(25):
        prices = [rng.uniform(-20, 200) for _ in range(24)]
        top = best(prices, BATTERY)
        assert top["money"] >= run(fixed_plan(), prices, BATTERY)["money"] - 1e-6
        for _ in range(40):
            plan = [rng.choice((CHARGE, IDLE, SELL)) for _ in range(24)]
            assert run(plan, prices, BATTERY)["money"] <= top["money"] + 1e-6


def test_the_optimiser_never_charges_and_sells_at_once():
    top = best([-50.0] * 24, BATTERY)
    assert all(min(c, d) < 1e-6 for c, d in zip(top["charge"], top["sell"], strict=True))


def test_the_answer_is_only_sent_when_asked_for():
    body = {"date": "2023-08-25", "plan": [0] * 24}
    assert client.post("/api/play", json=body).json()["best"] is None
    shown = client.post("/api/play", json={**body, "reveal": True}).json()
    assert shown["best"]["money"] > 0 and len(shown["best"]["plan"]) == 24


def test_bad_requests_are_refused():
    assert client.get("/api/day/1999-01-01").status_code == 404
    assert client.post("/api/play", json={"date": "2023-08-25", "plan": [7] * 24}).status_code == 422
    assert client.post("/api/play", json={"date": "2023-08-25", "plan": [0] * 3}).status_code == 422


@pytest.mark.skipif(not os.environ.get("DATABASE_URL"), reason="needs PostgreSQL")
def test_the_reporting_views_add_up():
    import psycopg

    from scripts.load_db import load

    load(os.environ["DATABASE_URL"])
    with psycopg.connect(os.environ["DATABASE_URL"]) as db:
        total = db.execute("select sum(hindsight_best) from monthly_revenue").fetchone()[0]
        direct = db.execute("select sum(hindsight_best) from backtest").fetchone()[0]
        assert total == direct > 0
        assert db.execute("select count(distinct hour) from price_by_hour").fetchone()[0] == 24
