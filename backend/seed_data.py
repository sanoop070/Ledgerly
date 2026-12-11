from datetime import date, timedelta
import random
from sqlalchemy.orm import Session
import bcrypt
from models import User, Transaction, PortfolioHolding, SavingsGoal, VirtualCard, Subscription


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))


DEMO_MERCHANTS = {
    "Food & Dining": [
        ("Swiggy", "Debited INR {amt} at SWIGGY INSTAMART via UPI", (180, 950)),
        ("Zomato", "Paid INR {amt} to ZOMATO ORDER via UPI", (220, 1250)),
        ("Blue Tokai Coffee", "POS Debit INR {amt} BLUE TOKAI ROASTERS", (260, 620)),
        ("Third Wave Coffee", "UPI/DR/{amt}/THIRD WAVE COFFEE", (240, 580)),
        ("Burma Burma", "Card txn INR {amt} at BURMA BURMA DINING", (1400, 3200)),
    ],
    "Clothes & Apparel": [
        ("Zara India", "Debited INR {amt} at ZARA INDIA RETAIL via UPI", (1990, 6490)),
        ("Uniqlo", "Card txn INR {amt} UNIQLO INDIA", (1490, 4990)),
        ("H&M", "UPI Debit INR {amt} H&M HENNES MAURITZ", (1299, 3999)),
        ("Nike Store", "POS INR {amt} NIKE INDIA", (3495, 8995)),
    ],
    "Groceries": [
        ("Zepto", "UPI Debit INR {amt} ZEPTO MARKETPLACE", (290, 1450)),
        ("Blinkit", "Paid INR {amt} to BLINKIT GROCERY via UPI", (320, 1680)),
        ("BigBasket", "Debited INR {amt} BIGBASKET SUPERMARKET", (850, 2800)),
    ],
    "Transport": [
        ("Uber India", "UPI Debit INR {amt} UBER TRIP", (140, 680)),
        ("BluSmart", "Paid INR {amt} BLUSMART MOBILITY", (210, 790)),
        ("IndianOil Fuel", "POS INR {amt} INDIANOIL PETROL", (1200, 3200)),
    ],
    "Electronics & Gear": [
        ("Apple Store", "Card txn INR {amt} APPLE INDIA", (2900, 14900)),
        ("Amazon Tech", "Debited INR {amt} AMAZON PAY INDIA", (799, 5499)),
        ("Keychron India", "UPI INR {amt} KEYCHRON MECHANICAL", (4500, 9500)),
    ],
    "Health": [
        ("Apollo Pharmacy", "UPI Debit INR {amt} APOLLO PHARMACY", (240, 1450)),
        ("Cult.fit", "Debited INR {amt} CUREFIT HEALTH", (1200, 2400)),
    ],
    "Entertainment": [
        ("PVR IMAX", "Paid INR {amt} BOOKMYSHOW PVR", (550, 1400)),
        ("Steam Games", "Card txn INR {amt} STEAM VALVE", (499, 2499)),
    ],
    "Bills": [
        ("BESCOM Power", "BillPay INR {amt} BESCOM ELECTRICITY", (1400, 2900)),
        ("Airtel Fiber", "AutoPay INR {amt} AIRTEL BROADBAND", (999, 1499)),
        ("Rent Transfer", "NEFT Debit INR {amt} APARTMENT RENT", (22000, 22000)),
    ],
}


def seed_demo_user(db: Session) -> User:
    existing = db.query(User).filter(User.email == "quant.demo@vantage.os").first()
    if existing:
        return existing

    user = User(
        email="quant.demo@vantage.os",
        full_name="Aarav Mehta (Quant Demo)",
        hashed_password=hash_password("VantageDemo2026!"),
        is_demo=True,
        risk_appetite="Aggressive Quant",
        currency="INR",
        zen_coins=680,
        monthly_budget_cap=88000.0,
    )
    db.add(user)
    db.flush()

    rng = random.Random(42)
    today = date.today()
    txs = []

    # 6 months of realistic transactions
    for m_offset in range(6):
        # Salary credit on 1st of each month
        month_base = (today.replace(day=1) - timedelta(days=m_offset * 30)).replace(day=1)
        txs.append(
            Transaction(
                user_id=user.id,
                tx_date=month_base,
                merchant="Quant Capital Tech Pvt Ltd",
                raw_description="NEFT Credit INR 165000.00 SALARY PAYROLL",
                category="Income",
                tx_type="credit",
                amount=165000.0,
                payment_method="NEFT",
                ml_confidence=0.99,
                is_anomaly=False,
            )
        )
        # Monthly Rent on 3rd
        rent_date = month_base + timedelta(days=2)
        if rent_date <= today:
            txs.append(
                Transaction(
                    user_id=user.id,
                    tx_date=rent_date,
                    merchant="Rent Transfer",
                    raw_description="NEFT Debit INR 22000.00 APARTMENT RENT",
                    category="Bills",
                    tx_type="debit",
                    amount=22000.0,
                    payment_method="NEFT",
                    ml_confidence=0.98,
                    is_anomaly=False,
                )
            )
        # Bills
        for b_day, (m_name, tmpl, (lo, hi)) in zip([6, 10], DEMO_MERCHANTS["Bills"][:2]):
            d = month_base + timedelta(days=b_day)
            if d <= today:
                amt = round(rng.uniform(lo, hi), 2)
                txs.append(
                    Transaction(
                        user_id=user.id,
                        tx_date=d,
                        merchant=m_name,
                        raw_description=tmpl.format(amt=amt),
                        category="Bills",
                        tx_type="debit",
                        amount=amt,
                        payment_method="AutoPay",
                        ml_confidence=0.96,
                    )
                )

        # Daily/regular transactions across categories
        for _ in range(28):
            cat = rng.choices(
                ["Food & Dining", "Groceries", "Transport", "Clothes & Apparel", "Electronics & Gear", "Health", "Entertainment"],
                weights=[32, 22, 18, 10, 6, 6, 6],
                k=1,
            )[0]
            m_name, tmpl, (lo, hi) = rng.choice(DEMO_MERCHANTS[cat])
            day_offset = rng.randint(0, 27)
            d = month_base + timedelta(days=day_offset)
            if d > today:
                continue
            amt = round(rng.uniform(lo, hi), 2)
            txs.append(
                Transaction(
                    user_id=user.id,
                    tx_date=d,
                    merchant=m_name,
                    raw_description=tmpl.format(amt=amt),
                    category=cat,
                    tx_type="debit",
                    amount=amt,
                    payment_method=rng.choice(["UPI", "VISA 6902", "MC 2178"]),
                    ml_confidence=round(rng.uniform(0.89, 0.99), 2),
                )
            )

    # Inject 2 clear statistical anomalies in the current month for the Isolation Forest demo
    txs.append(
        Transaction(
            user_id=user.id,
            tx_date=today - timedelta(days=2),
            merchant="Zara India",
            raw_description="Card txn INR 18950.00 ZARA INDIA FLAGSHIP",
            category="Clothes & Apparel",
            tx_type="debit",
            amount=18950.0,
            payment_method="VISA 6902",
            ml_confidence=0.96,
            is_anomaly=True,
            anomaly_reason="3.4x above 90-day Clothes & Apparel baseline",
        )
    )
    txs.append(
        Transaction(
            user_id=user.id,
            tx_date=today - timedelta(days=4),
            merchant="Apple Store",
            raw_description="Card txn INR 28400.00 APPLE INDIA BKC",
            category="Electronics & Gear",
            tx_type="debit",
            amount=28400.0,
            payment_method="AMEX 4410",
            ml_confidence=0.97,
            is_anomaly=True,
            anomaly_reason="High-value single-day discretionary outlier",
        )
    )
    db.add_all(txs)

    # Portfolio Holdings
    holdings = [
        PortfolioHolding(
            user_id=user.id,
            ticker="NVDA",
            name="NVIDIA Corporation",
            asset_class="EQUITY",
            quantity=18.0,
            avg_buy_price=96.50,
            currency="USD",
            dividend_yield=0.03,
            historical_cagr=62.4,
            win_rate=0.78,
        ),
        PortfolioHolding(
            user_id=user.id,
            ticker="AAPL",
            name="Apple Inc.",
            asset_class="EQUITY",
            quantity=24.0,
            avg_buy_price=182.00,
            currency="USD",
            dividend_yield=0.48,
            historical_cagr=24.8,
            win_rate=0.71,
        ),
        PortfolioHolding(
            user_id=user.id,
            ticker="RELIANCE.NS",
            name="Reliance Industries Ltd",
            asset_class="EQUITY",
            quantity=95.0,
            avg_buy_price=1210.00,
            currency="INR",
            dividend_yield=0.38,
            historical_cagr=18.2,
            win_rate=0.66,
        ),
        PortfolioHolding(
            user_id=user.id,
            ticker="TCS.NS",
            name="Tata Consultancy Services",
            asset_class="EQUITY",
            quantity=45.0,
            avg_buy_price=3680.00,
            currency="INR",
            dividend_yield=2.85,
            historical_cagr=16.5,
            win_rate=0.69,
        ),
        PortfolioHolding(
            user_id=user.id,
            ticker="INFY.NS",
            name="Infosys Limited",
            asset_class="EQUITY",
            quantity=110.0,
            avg_buy_price=1490.00,
            currency="INR",
            dividend_yield=2.45,
            historical_cagr=15.4,
            win_rate=0.64,
        ),
        PortfolioHolding(
            user_id=user.id,
            ticker="BTC-USD",
            name="Bitcoin Spot",
            asset_class="CRYPTO",
            quantity=0.14,
            avg_buy_price=64500.00,
            currency="USD",
            dividend_yield=0.0,
            historical_cagr=48.1,
            win_rate=0.61,
        ),
    ]
    db.add_all(holdings)

    # Savings Goals
    goals = [
        SavingsGoal(
            user_id=user.id,
            title="Emergency Runway (6M)",
            target_amount=500000.0,
            current_amount=365000.0,
            monthly_contribution=18000.0,
            expected_return_pct=7.2,
            target_date=today + timedelta(days=240),
            auto_sweep=True,
        ),
        SavingsGoal(
            user_id=user.id,
            title="Europe Quant Summit & Trip",
            target_amount=280000.0,
            current_amount=142000.0,
            monthly_contribution=15000.0,
            expected_return_pct=10.5,
            target_date=today + timedelta(days=270),
            auto_sweep=True,
        ),
        SavingsGoal(
            user_id=user.id,
            title="Workstation GPU Rig",
            target_amount=220000.0,
            current_amount=168000.0,
            monthly_contribution=12000.0,
            expected_return_pct=8.5,
            target_date=today + timedelta(days=135),
            auto_sweep=False,
        ),
    ]
    db.add_all(goals)

    # Virtual Cards
    cards = [
        VirtualCard(
            user_id=user.id,
            network="VISA",
            label="VANTAGE OBSIDIAN BLACK",
            last4="6902",
            expiry="09/29",
            balance=248500.0,
            monthly_limit=150000.0,
            card_theme="obsidian",
            is_frozen=False,
        ),
        VirtualCard(
            user_id=user.id,
            network="MASTERCARD",
            label="SWISS SAND LIQUIDITY",
            last4="2178",
            expiry="11/28",
            balance=112400.0,
            monthly_limit=80000.0,
            card_theme="sand",
            is_frozen=False,
        ),
        VirtualCard(
            user_id=user.id,
            network="AMEX",
            label="ELECTRIC ALPHA CORP",
            last4="4410",
            expiry="04/30",
            balance=89200.0,
            monthly_limit=120000.0,
            card_theme="orange",
            is_frozen=False,
        ),
    ]
    db.add_all(cards)

    # Subscriptions
    subs = [
        Subscription(user_id=user.id, name="Spotify Duo", amount=149.0, billing_cycle="Monthly", next_billing_date=today + timedelta(days=5), category="Entertainment"),
        Subscription(user_id=user.id, name="Apple iCloud+ 2TB", amount=749.0, billing_cycle="Monthly", next_billing_date=today + timedelta(days=9), category="Bills"),
        Subscription(user_id=user.id, name="AWS Cloud Sandbox", amount=2450.0, billing_cycle="Monthly", next_billing_date=today + timedelta(days=14), category="Electronics & Gear"),
        Subscription(user_id=user.id, name="Cult.fit Pro", amount=1499.0, billing_cycle="Monthly", next_billing_date=today + timedelta(days=19), category="Health"),
        Subscription(user_id=user.id, name="Spotify Duo (Duplicate)", amount=149.0, billing_cycle="Monthly", next_billing_date=today + timedelta(days=6), category="Entertainment", is_duplicate_flagged=True),
    ]
    db.add_all(subs)
    db.commit()
    db.refresh(user)
    return user
