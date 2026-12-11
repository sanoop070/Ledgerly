from datetime import datetime, date
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Date, ForeignKey, Text
from sqlalchemy.orm import relationship
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(120), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_demo = Column(Boolean, default=False)
    risk_appetite = Column(String(32), default="Moderate-Aggressive")
    currency = Column(String(8), default="INR")
    zen_coins = Column(Integer, default=420)
    monthly_budget_cap = Column(Float, default=85000.0)
    created_at = Column(DateTime, default=datetime.utcnow)

    transactions = relationship("Transaction", back_populates="user", cascade="all, delete-orphan")
    holdings = relationship("PortfolioHolding", back_populates="user", cascade="all, delete-orphan")
    goals = relationship("SavingsGoal", back_populates="user", cascade="all, delete-orphan")
    cards = relationship("VirtualCard", back_populates="user", cascade="all, delete-orphan")
    subscriptions = relationship("Subscription", back_populates="user", cascade="all, delete-orphan")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    tx_date = Column(Date, nullable=False, index=True)
    merchant = Column(String(160), nullable=False)
    raw_description = Column(Text, nullable=True)
    category = Column(String(64), nullable=False, index=True)
    tx_type = Column(String(16), nullable=False)  # "debit" | "credit"
    amount = Column(Float, nullable=False)
    payment_method = Column(String(64), default="UPI")
    ml_confidence = Column(Float, default=0.95)
    is_anomaly = Column(Boolean, default=False)
    anomaly_reason = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="transactions")


class PortfolioHolding(Base):
    __tablename__ = "portfolio_holdings"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    ticker = Column(String(32), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    asset_class = Column(String(32), default="EQUITY")  # EQUITY | ETF | CRYPTO
    quantity = Column(Float, nullable=False)
    avg_buy_price = Column(Float, nullable=False)
    currency = Column(String(8), default="USD")
    dividend_yield = Column(Float, default=0.0)
    historical_cagr = Column(Float, default=14.0)
    win_rate = Column(Float, default=0.62)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="holdings")


class SavingsGoal(Base):
    __tablename__ = "savings_goals"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(120), nullable=False)
    target_amount = Column(Float, nullable=False)
    current_amount = Column(Float, default=0.0)
    monthly_contribution = Column(Float, default=5000.0)
    expected_return_pct = Column(Float, default=12.0)
    target_date = Column(Date, nullable=True)
    auto_sweep = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="goals")


class VirtualCard(Base):
    __tablename__ = "virtual_cards"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    network = Column(String(32), nullable=False)  # VISA | MASTERCARD | AMEX
    label = Column(String(64), nullable=False)
    last4 = Column(String(4), nullable=False)
    expiry = Column(String(8), nullable=False)
    balance = Column(Float, default=0.0)
    monthly_limit = Column(Float, default=100000.0)
    card_theme = Column(String(16), default="obsidian")  # obsidian | sand | orange | white
    is_frozen = Column(Boolean, default=False)

    user = relationship("User", back_populates="cards")


class Subscription(Base):
    __tablename__ = "subscriptions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String(80), nullable=False)
    amount = Column(Float, nullable=False)
    billing_cycle = Column(String(24), default="Monthly")
    next_billing_date = Column(Date, nullable=False)
    category = Column(String(64), default="Subscriptions")
    is_duplicate_flagged = Column(Boolean, default=False)

    user = relationship("User", back_populates="subscriptions")
