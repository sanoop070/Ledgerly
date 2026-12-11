import os
import sys
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from main import app
from routers.savings import compute_compound_schedule


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="module")
def demo_headers(client):
    res = client.post("/api/auth/demo")
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    return {"Authorization": f"Bearer {data['access_token']}"}


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_compound_interest_deterministic_math():
    # 10,000 initial + 0 monthly at 10% for 1 year monthly compounding
    res = compute_compound_schedule(10000.0, 0.0, 10.0, 1, inflation_adjusted=False)
    expected = round(10000.0 * ((1 + 0.10 / 12) ** 12), 2)
    assert abs(res["final_corpus"] - expected) < 0.05
    assert res["total_principal"] == 10000.0
    assert len(res["yearly_breakdown"]) == 1

    # SIP test: 0 initial + 5000/mo at 12% for 5 years
    sip = compute_compound_schedule(0.0, 5000.0, 12.0, 5, inflation_adjusted=False)
    assert sip["total_principal"] == 300000.0
    assert sip["final_corpus"] > 400000.0
    assert sip["total_wealth_gained"] == round(sip["final_corpus"] - sip["total_principal"], 2)


def test_dashboard_and_card_ledger(client, demo_headers):
    res = client.get("/api/dashboard/summary", headers=demo_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["net_worth"] > 0
    assert len(data["cards"]) >= 3
    assert len(data["goals"]) >= 3
    assert len(data["subscriptions"]) >= 4

    card_id = data["cards"][0]["id"]
    orig_bal = data["cards"][0]["balance"]

    # Top up card
    topup = client.post(
        "/api/dashboard/cards/action",
        json={"card_id": card_id, "action": "topup", "amount": 5000.0},
        headers=demo_headers,
    )
    assert topup.status_code == 200
    assert abs(topup.json()["balance"] - (orig_bal + 5000.0)) < 0.01

    # Transfer from card
    xfer = client.post(
        "/api/dashboard/transfer",
        json={"from_card_id": card_id, "to_label": "Index Vault", "amount": 2000.0},
        headers=demo_headers,
    )
    assert xfer.status_code == 200
    assert abs(xfer.json()["new_balance"] - (orig_bal + 3000.0)) < 0.01


def test_budget_nlp_and_anomalies(client, demo_headers):
    sms = client.post(
        "/api/budget/parse-sms",
        json={"raw_text": "Debited INR 2,450.00 at ZARA INDIA RETAIL via UPI"},
        headers=demo_headers,
    )
    assert sms.status_code == 200
    assert sms.json()["predicted_category"] == "Clothes & Apparel"
    assert sms.json()["confidence"] > 0.5

    ov = client.get("/api/budget/overview", headers=demo_headers)
    assert ov.status_code == 200
    body = ov.json()
    assert "forecast" in body
    assert body["forecast"]["safe_to_spend_daily"] >= 0
    assert len(body["anomalies"]) >= 1


def test_stocks_screener_portfolio_and_ipos(client, demo_headers):
    q = client.get("/api/stocks/quote?ticker=NVDA&timeframe=1M", headers=demo_headers)
    assert q.status_code == 200
    assert q.json()["ticker"] == "NVDA"
    assert 0 <= q.json()["alpha"]["alpha_score"] <= 100

    scr = client.get("/api/stocks/screener", headers=demo_headers)
    assert scr.status_code == 200
    assert len(scr.json()["screener"]) >= 5

    pf = client.get("/api/stocks/portfolio", headers=demo_headers)
    assert pf.status_code == 200
    assert pf.json()["highest_yield"] is not None

    ipos = client.get("/api/stocks/ipos", headers=demo_headers)
    assert ipos.status_code == 200
    assert len(ipos.json()["ipos"]) >= 3


def test_savings_endpoints(client, demo_headers):
    sim = client.post(
        "/api/savings/simulate",
        json={
            "initial_principal": 50000,
            "monthly_contribution": 10000,
            "annual_return_pct": 12.0,
            "years": 10,
            "inflation_adjusted": True,
        },
        headers=demo_headers,
    )
    assert sim.status_code == 200
    assert sim.json()["final_corpus"] > 1000000

    ru = client.get("/api/savings/roundups", headers=demo_headers)
    assert ru.status_code == 200
    assert ru.json()["projected_5y_etf"] > 0


def test_agentic_advisor_streaming(client, demo_headers):
    res = client.post(
        "/api/advisor/chat",
        json={
            "message": "I spent too much on clothes this month, how much should I cut back so I can invest 15000 into the highest-yielding stock in my portfolio?",
            "active_page": "budget",
        },
        headers=demo_headers,
    )
    assert res.status_code == 200
    text = res.text
    assert "tool_call" in text
    assert "get_budget_and_anomalies" in text
    assert "get_portfolio_performance" in text
    assert "simulate_savings_projection" in text
    assert "What" in text and "Next" in text
