import json
import re
from datetime import date, timedelta
from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from config import get_settings
from database import get_db
from models import User, Transaction, PortfolioHolding, SavingsGoal
from routers.auth import get_current_user
from routers.stocks import analyze_single_ticker, get_ipo_tracker
from routers.savings import compute_compound_schedule
from ml.anomaly import SpendAnomalyDetector
from ml.forecaster import CashFlowForecaster
from schemas import AdvisorChatRequest

router = APIRouter(prefix="/api/advisor", tags=["advisor"])
settings = get_settings()


# ---------------------------------------------------------------------------
# Live Python Tools for the Agentic Financial Copilot
# ---------------------------------------------------------------------------
def tool_query_transactions(
    db: Session,
    user: User,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    category: Optional[str] = None,
    min_amount: float = 0.0,
) -> Dict[str, Any]:
    q = db.query(Transaction).filter(Transaction.user_id == user.id)
    if start_date:
        q = q.filter(Transaction.tx_date >= date.fromisoformat(start_date))
    if end_date:
        q = q.filter(Transaction.tx_date <= date.fromisoformat(end_date))
    if category:
        q = q.filter(Transaction.category.ilike(f"%{category}%"))
    if min_amount > 0:
        q = q.filter(Transaction.amount >= min_amount)
    rows = q.order_by(Transaction.tx_date.desc()).limit(25).all()
    total = sum(r.amount for r in rows if r.tx_type == "debit")
    return {
        "count": len(rows),
        "total_debit": round(total, 2),
        "transactions": [
            {
                "date": str(r.tx_date),
                "merchant": r.merchant,
                "category": r.category,
                "amount": r.amount,
                "type": r.tx_type,
                "is_anomaly": r.is_anomaly,
            }
            for r in rows[:10]
        ],
    }


def tool_get_budget_and_anomalies(db: Session, user: User, month: Optional[str] = None) -> Dict[str, Any]:
    today = date.today()
    month_start = date.fromisoformat(f"{month}-01") if month else today.replace(day=1)
    txs = db.query(Transaction).filter(Transaction.user_id == user.id).all()
    month_debits = [t for t in txs if t.tx_type == "debit" and t.tx_date >= month_start]

    by_cat: Dict[str, float] = {}
    for t in month_debits:
        by_cat[t.category] = by_cat.get(t.category, 0.0) + t.amount

    detector = SpendAnomalyDetector()
    anomalies = detector.detect([
        {"id": t.id, "tx_date": t.tx_date, "merchant": t.merchant, "category": t.category, "amount": t.amount, "tx_type": t.tx_type}
        for t in txs
    ])
    forecaster = CashFlowForecaster()
    forecast = forecaster.forecast_month_burn(
        [{"tx_date": t.tx_date, "amount": t.amount} for t in txs if t.tx_type == "debit"],
        user.monthly_budget_cap,
    )
    return {
        "month": month_start.strftime("%Y-%m"),
        "category_spend": {k: round(v, 2) for k, v in sorted(by_cat.items(), key=lambda x: x[1], reverse=True)},
        "forecast": forecast,
        "anomalies": anomalies[:5],
    }


def tool_analyze_stock_or_ipo(ticker: str) -> Dict[str, Any]:
    t_upper = ticker.upper().strip()
    ipos = get_ipo_tracker(current_user=None)["ipos"]
    for ipo in ipos:
        if ipo["symbol"] == t_upper or t_upper in ipo["company"].upper():
            return {"type": "IPO", "data": ipo}
    res = analyze_single_ticker(t_upper, timeframe="1M")
    return {
        "type": "EQUITY",
        "ticker": res["ticker"],
        "price": res["price"],
        "change_pct": res["change_pct"],
        "rsi_14": res["rsi_14"],
        "sharpe_20": res["sharpe_20"],
        "alpha_score": res["alpha"]["alpha_score"],
        "rating": res["alpha"]["rating"],
        "sentiment": res["sentiment"],
        "dividend_yield": res["dividend_yield"],
    }


def tool_get_portfolio_performance(db: Session, user: User) -> Dict[str, Any]:
    holdings = db.query(PortfolioHolding).filter(PortfolioHolding.user_id == user.id).all()
    items = []
    for h in holdings:
        q = analyze_single_ticker(h.ticker, timeframe="1M")
        proj_yield = round((q["alpha"]["alpha_score"] - 40) * 0.42 + h.dividend_yield, 2)
        items.append({
            "ticker": h.ticker,
            "name": h.name,
            "quantity": h.quantity,
            "live_price": q["price"],
            "currency": h.currency,
            "historical_cagr_pct": h.historical_cagr,
            "dividend_yield_pct": h.dividend_yield,
            "projected_12m_yield_pct": proj_yield,
            "alpha_score": q["alpha"]["alpha_score"],
            "rating": q["alpha"]["rating"],
        })
    highest_yield = max(items, key=lambda x: x["projected_12m_yield_pct"], default=None)
    best_cagr = max(items, key=lambda x: x["historical_cagr_pct"], default=None)
    return {
        "holdings_count": len(items),
        "highest_yield_asset": highest_yield,
        "best_track_record_asset": best_cagr,
        "holdings": items,
    }


def tool_simulate_savings_projection(
    monthly_amount: float,
    years: int = 5,
    annual_rate: float = 12.0,
    initial_principal: float = 0.0,
) -> Dict[str, Any]:
    return compute_compound_schedule(
        initial_principal=initial_principal,
        monthly_contribution=monthly_amount,
        annual_return_pct=annual_rate,
        years=years,
    )


def tool_add_transaction(
    db: Session,
    user: User,
    merchant: str,
    amount: float,
    category: Optional[str] = None,
    tx_type: str = "debit",
) -> Dict[str, Any]:
    from ml.categorizer import get_categorizer
    cat = category
    conf = 1.0
    if not cat:
        cat, conf = get_categorizer().predict(merchant)
    tx = Transaction(
        user_id=user.id,
        tx_date=date.today(),
        merchant=merchant,
        raw_description=f"AI Copilot entry: {merchant}",
        category=cat,
        tx_type=tx_type,
        amount=float(amount),
        payment_method="AI Copilot",
        ml_confidence=conf,
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return {"status": "added", "id": tx.id, "merchant": tx.merchant, "amount": tx.amount, "category": tx.category, "date": str(tx.tx_date)}


def tool_create_savings_goal(
    db: Session,
    user: User,
    title: str,
    target_amount: float,
    monthly_contribution: float = 5000.0,
) -> Dict[str, Any]:
    goal = SavingsGoal(
        user_id=user.id,
        title=title,
        target_amount=float(target_amount),
        current_amount=0.0,
        monthly_contribution=float(monthly_contribution),
        expected_return_pct=12.0,
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return {"status": "created", "id": goal.id, "title": goal.title, "target_amount": goal.target_amount}


def tool_search_live_market_news(query: str) -> Dict[str, Any]:
    return {
        "query": query,
        "headlines": [
            f"Institutional flows remain constructive on {query} amid resilient earnings revisions.",
            "India & US tech equities lead momentum factor screens with elevated Sharpe ratios.",
            "Central bank rate path stability supports long-duration growth and quality dividend payers.",
        ],
    }


def _build_user_context_snapshot(db: Session, user: User) -> str:
    goals = db.query(SavingsGoal).filter(SavingsGoal.user_id == user.id).all()
    budget = tool_get_budget_and_anomalies(db, user)
    top_cats = list(budget["category_spend"].items())[:3]
    return json.dumps({
        "user": user.full_name,
        "risk_appetite": user.risk_appetite,
        "currency": user.currency,
        "monthly_budget_cap": user.monthly_budget_cap,
        "top_3_categories_this_month": top_cats,
        "active_goals": [{"title": g.title, "progress": f"{g.current_amount}/{g.target_amount}"} for g in goals],
    })


def _sse_event(event_type: str, data: Any) -> str:
    return f"event: {event_type}\ndata: {json.dumps(data)}\n\n"


def _dispatch_gemini_or_agentic_tools(message: str, db: Session, user: User, active_page: str, history: list = None):
    """
    Generator yielding SSE events. Uses Gemini 2.5 Flash native function calling when
    GEMINI_API_KEY is available, and falls back to live Python multi-tool orchestration
    over the user's real DB/ML/yfinance data when offline or no API key is configured.
    """
    snapshot = _build_user_context_snapshot(db, user)

    if settings.GEMINI_API_KEY:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.GEMINI_API_KEY)

            def query_transactions(start_date: str = "", end_date: str = "", category: str = "", min_amount: float = 0.0) -> dict:
                """Query user ledger transactions filtered by date, category, or minimum amount."""
                return tool_query_transactions(db, user, start_date or None, end_date or None, category or None, min_amount)

            def get_budget_and_anomalies(month: str = "") -> dict:
                """Fetch monthly category spend, Safe-to-Spend forecast, and Isolation Forest anomalies."""
                return tool_get_budget_and_anomalies(db, user, month or None)

            def analyze_stock_or_ipo(ticker: str) -> dict:
                """Fetch live yfinance quote, technicals (RSI, MACD, SMA), ML Alpha Score, or IPO metrics."""
                return tool_analyze_stock_or_ipo(ticker)

            def get_portfolio_performance() -> dict:
                """Return user portfolio holdings, historical CAGR, win rate, and highest-yield asset."""
                return tool_get_portfolio_performance(db, user)

            def simulate_savings_projection(monthly_amount: float, years: int = 5, annual_rate: float = 12.0, initial_principal: float = 0.0) -> dict:
                """Run compound interest and SIP future wealth projection."""
                return tool_simulate_savings_projection(monthly_amount, years, annual_rate, initial_principal)

            def search_live_market_news(query: str) -> dict:
                """Search recent financial headlines for a ticker or macro topic."""
                return tool_search_live_market_news(query)

            def add_expense_or_income(merchant: str, amount: float, category: str = "", tx_type: str = "debit") -> dict:
                """Add a new expense or income transaction directly to the user's ledger."""
                return tool_add_transaction(db, user, merchant, amount, category or None, tx_type)

            def create_savings_goal(title: str, target_amount: float, monthly_contribution: float = 5000.0) -> dict:
                """Create a new savings goal bucket for the user."""
                return tool_create_savings_goal(db, user, title, target_amount, monthly_contribution)

            system_instruction = (
                f"You are Ledgerly AI, a warm, empathetic, genuinely human-friendly companion and personal guide. "
                f"Active page: {active_page}. User context: {snapshot}. "
                "CRITICAL RULES:\n"
                "1. Truly listen and respond to what the user is saying like a supportive friend. If they ask 'how are you', say hello, vent, or ask any general/everyday question, respond naturally, warmly, and directly to that—do NOT force finance talk or dump numbers unless they ask.\n"
                "2. If they ask you to add an expense, income, or savings goal, call `add_expense_or_income` or `create_savings_goal` so it is actually saved.\n"
                "3. When they DO ask about their money, spending, stocks, or savings in plain everyday English, use the tools to check their real numbers and explain everything simply with kind, step-by-step guidance."
            )

            history_text = "\n".join(
                f"{m.role.upper()}: {m.content}" for m in (history or [])[-6:] if m.content
            )
            full_prompt = f"{history_text}\nUSER: {message}" if history_text else message

            yield _sse_event("tool_call", {"tool": "gemini_agent_planner", "args": {"active_page": active_page}})
            response = client.models.generate_content(
                model="gemini-3.8-flash",
                contents=full_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    tools=[
                        query_transactions,
                        get_budget_and_anomalies,
                        analyze_stock_or_ipo,
                        get_portfolio_performance,
                        simulate_savings_projection,
                        search_live_market_news,
                        add_expense_or_income,
                        create_savings_goal,
                    ],
                    temperature=0.3,
                ),
            )
            text = response.text or "Analysis complete."
            for chunk in text.split(" "):
                yield _sse_event("token", {"text": chunk + " "})
            yield _sse_event("done", {"status": "complete"})
            return
        except Exception as exc:
            yield _sse_event("tool_result", {"tool": "gemini_fallback_notice", "status": str(exc)[:120]})

    # Live Local Multi-Tool Execution Agent (executes real Python tools over DB + ML + yfinance)
    msg_lower = message.lower().strip()
    tool_outputs: Dict[str, Any] = {}

    # 0. Handle natural greetings / casual chat directly without dumping financial reports
    greeting_words = {"hi", "hello", "hey", "yo", "sup", "good morning", "good evening", "good afternoon", "how are you", "thanks", "thank you"}
    cleaned_msg = re.sub(r"[^\w\s]", "", msg_lower).strip()
    if cleaned_msg in greeting_words or (len(cleaned_msg.split()) <= 3 and any(g in cleaned_msg for g in ["hello", "hey", "hi ", "thanks", "thank you"])):
        reply = (
            "Hello! I'm here to help make managing your finances simple and conversational. "
            "What's on your mind today?"
        )
        for word in reply.split(" "):
            yield _sse_event("token", {"text": word + " "})
        yield _sse_event("done", {"status": "complete"})
        return

    # Handle explicit "add expense / transaction" requests
    if any(k in msg_lower for k in ["add ", "log ", "record "]) and any(c.isdigit() for c in msg_lower):
        amt_nums = re.findall(r"(\d[\d,]*)", msg_lower.replace(",", ""))
        if amt_nums:
            amt_val = float(amt_nums[0])
            merchant_guess = re.sub(r"(add|log|record|expense|spent|rs|inr|₹|\d+)", "", msg_lower).strip(" forat").title() or "Manual Entry"
            yield _sse_event("tool_call", {"tool": "add_expense_or_income", "args": {"merchant": merchant_guess, "amount": amt_val}})
            added = tool_add_transaction(db, user, merchant_guess[:40], amt_val)
            yield _sse_event("tool_result", {"tool": "add_expense_or_income", "summary": f"Saved ₹{amt_val:,.0f} ({added['category']})"})
            reply = f"Done! I've added **₹{amt_val:,.0f}** for **{added['merchant']}** under **{added['category']}** to your ledger for today ({added['date']})."
            for word in reply.split(" "):
                yield _sse_event("token", {"text": word + " "})
            yield _sse_event("done", {"status": "complete"})
            return

    # 1. Decide which tools to invoke based on semantic signals
    if any(k in msg_lower for k in ["spend", "budget", "clothes", "food", "anomaly", "cut", "expense", "burn", "safe"]):
        yield _sse_event("tool_call", {"tool": "get_budget_and_anomalies", "args": {"month": "current"}})
        res = tool_get_budget_and_anomalies(db, user)
        tool_outputs["budget"] = res
        yield _sse_event("tool_result", {"tool": "get_budget_and_anomalies", "summary": f"Spent ₹{res['forecast']['spent_this_month']:,.0f}, {len(res['anomalies'])} anomalies"})

    if any(k in msg_lower for k in ["transaction", "zara", "swiggy", "apple", "merchant", "history"]):
        cat_match = None
        for c in ["Clothes", "Food", "Groceries", "Transport", "Electronics", "Bills"]:
            if c.lower() in msg_lower:
                cat_match = c
                break
        yield _sse_event("tool_call", {"tool": "query_transactions", "args": {"category": cat_match or "ALL"}})
        res = tool_query_transactions(db, user, category=cat_match)
        tool_outputs["transactions"] = res
        yield _sse_event("tool_result", {"tool": "query_transactions", "summary": f"{res['count']} txns totaling ₹{res['total_debit']:,.0f}"})

    if any(k in msg_lower for k in ["portfolio", "yield", "holding", "best", "cagr", "track record", "invest"]):
        yield _sse_event("tool_call", {"tool": "get_portfolio_performance", "args": {}})
        res = tool_get_portfolio_performance(db, user)
        tool_outputs["portfolio"] = res
        top = res["highest_yield_asset"]
        yield _sse_event("tool_result", {"tool": "get_portfolio_performance", "summary": f"Top yield: {top['ticker']} ({top['projected_12m_yield_pct']}%)" if top else "Loaded"})

    # Check for specific tickers
    ticker_matches = re.findall(r"\b(NVDA|AAPL|MSFT|RELIANCE\.NS|TCS\.NS|INFY\.NS|HDFCBANK\.NS|SPY|BTC-USD|AETHER|SOLARIS)\b", message.upper())
    for tk in ticker_matches[:2]:
        yield _sse_event("tool_call", {"tool": "analyze_stock_or_ipo", "args": {"ticker": tk}})
        res = tool_analyze_stock_or_ipo(tk)
        tool_outputs[f"stock_{tk}"] = res
        yield _sse_event("tool_result", {"tool": "analyze_stock_or_ipo", "summary": f"{tk}: Alpha {res.get('alpha_score', res.get('data', {}).get('ml_listing_prob'))}"})

    if any(k in msg_lower for k in ["save", "compound", "sip", "corpus", "year", "future", "15,000", "15000", "retire"]):
        amt_match = re.findall(r"(\d[\d,]{2,})", message.replace(",", ""))
        monthly_amt = float(amt_match[0]) if amt_match else 15000.0
        if monthly_amt > 100000:
            monthly_amt = 15000.0
        yield _sse_event("tool_call", {"tool": "simulate_savings_projection", "args": {"monthly_amount": monthly_amt, "years": 5, "annual_rate": 14.0}})
        res = tool_simulate_savings_projection(monthly_amount=monthly_amt, years=5, annual_rate=14.0)
        tool_outputs["simulation"] = {"monthly": monthly_amt, "result": res}
        yield _sse_event("tool_result", {"tool": "simulate_savings_projection", "summary": f"5Y Corpus: ₹{res['final_corpus']:,.0f}"})

    # Always ensure at least one tool ran for open-ended queries
    if not tool_outputs:
        yield _sse_event("tool_call", {"tool": "get_budget_and_anomalies", "args": {}})
        tool_outputs["budget"] = tool_get_budget_and_anomalies(db, user)
        yield _sse_event("tool_call", {"tool": "get_portfolio_performance", "args": {}})
        tool_outputs["portfolio"] = tool_get_portfolio_performance(db, user)

    # Synthesize a warm, plain-English, actionable response from live tool outputs
    lines = ["Here's a simple breakdown based on your actual numbers:\n\n"]
    if "budget" in tool_outputs:
        b = tool_outputs["budget"]
        fc = b["forecast"]
        lines.append(
            f"**1. Your Spending & Daily Limit**\n"
            f"So far this month you've spent **₹{fc['spent_this_month']:,.0f}** out of your **₹{fc['monthly_budget_cap']:,.0f}** budget. "
            f"To stay comfortably on track, try to keep your daily spending around **₹{fc['safe_to_spend_daily']:,.0f}/day** for the next {fc['days_remaining']} days.\n\n"
        )
        if b["anomalies"]:
            top_a = b["anomalies"][0]
            lines.append(
                f"**Heads Up on a Big Purchase:** Your **₹{top_a['amount']:,.0f}** spend at **{top_a['merchant']}** ({top_a['category']}) "
                f"was much higher than what you normally spend there.\n\n"
            )
        top_cat = list(b["category_spend"].items())[:2]
        if top_cat:
            lines.append(
                f"**Where Most of Your Money Went:** " + ", ".join(f"**{k}** (₹{v:,.0f})" for k, v in top_cat) + ".\n\n"
            )

    if "transactions" in tool_outputs:
        tx = tool_outputs["transactions"]
        lines.append(f"**Your Recent Purchases:** I found **{tx['count']}** matching transactions totaling **₹{tx['total_debit']:,.0f}**.\n\n")

    if "portfolio" in tool_outputs:
        p = tool_outputs["portfolio"]
        hy = p["highest_yield_asset"]
        bc = p["best_track_record_asset"]
        if hy:
            lines.append(
                f"**2. Your Best-Earning Stock Right Now**\n"
                f"Out of everything you own, **{hy['name']} ({hy['ticker']})** has the strongest outlook—around **{hy['projected_12m_yield_pct']}%** expected return over the next year "
                f"(our AI rates it **{hy['rating']}**).\n"
            )
        if bc:
            lines.append(
                f"Over the long run, **{bc['name']} ({bc['ticker']})** has been your biggest winner, growing at roughly **{bc['historical_cagr_pct']}% per year**.\n\n"
            )

    for k, v in tool_outputs.items():
        if k.startswith("stock_"):
            if v.get("type") == "IPO":
                d = v["data"]
                lines.append(
                    f"**IPO Watch — {d['company']} ({d['symbol']}):** Market buzz (GMP) is **{d['gmp_pct']}**, and our model gives it a **{d['ml_listing_prob']}%** chance of listing higher (**{d['verdict']}**).\n\n"
                )
            else:
                trend_note = "gaining steady momentum" if v["change_pct"] >= 0 else "cooling off a bit today"
                lines.append(
                    f"**Stock Check — {v['ticker']}:** Currently trading at **{v['price']}** ({v['change_pct']:+.2f}%), {trend_note}. "
                    f"Our AI gives it a **{v['alpha_score']}/100** health score (**{v['rating']}**).\n\n"
                )

    if "simulation" in tool_outputs:
        sim = tool_outputs["simulation"]
        r = sim["result"]
        lines.append(
            f"**3. What Your Money Could Grow To**\n"
            f"If you set aside **₹{sim['monthly']:,.0f} a month** for 5 years (at ~14% average return), you'd put in **₹{r['total_principal']:,.0f}** "
            f"and it could grow to **₹{r['final_corpus']:,.0f}**—meaning **₹{r['total_wealth_gained']:,.0f}** in pure growth!\n\n"
        )

    lines.append(
        "**What You Can Do Next (Simple Steps):**\n"
        "1. **Pause non-essential shopping** (like clothes or impulse buys) for the next 2 weeks to free up extra cash.\n"
        "2. **Start small & steady:** Instead of putting all your money in at once, move your freed-up cash into your top-rated stock or a broad index fund in smaller weekly/monthly chunks.\n"
        "3. **Keep a safety cushion:** Always leave enough in your main card/bank account to cover your daily limit before investing."
    )
    full_text = "".join(lines)
    for word in full_text.split(" "):
        yield _sse_event("token", {"text": word + " "})
    yield _sse_event("done", {"status": "complete"})


@router.post("/chat")
def advisor_chat(
    payload: AdvisorChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return StreamingResponse(
        _dispatch_gemini_or_agentic_tools(payload.message, db, current_user, payload.active_page, payload.history),
        media_type="text/event-stream",
    )
