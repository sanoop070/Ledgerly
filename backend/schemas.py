from datetime import date, datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class UserCreate(BaseModel):
    email: str
    full_name: str
    password: str


class UserLogin(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]


class TransactionCreate(BaseModel):
    tx_date: date
    merchant: str
    raw_description: Optional[str] = None
    category: Optional[str] = None
    tx_type: str = "debit"
    amount: float
    payment_method: str = "UPI"


class TransactionOut(BaseModel):
    id: int
    tx_date: date
    merchant: str
    raw_description: Optional[str] = None
    category: str
    tx_type: str
    amount: float
    payment_method: str
    ml_confidence: float
    is_anomaly: bool
    anomaly_reason: Optional[str] = None

    class Config:
        from_attributes = True


class ParseSMSRequest(BaseModel):
    raw_text: str


class SavingsGoalCreate(BaseModel):
    title: str
    target_amount: float
    current_amount: float = 0.0
    monthly_contribution: float = 5000.0
    expected_return_pct: float = 12.0
    target_date: Optional[date] = None
    auto_sweep: bool = True


class SavingsSimulateRequest(BaseModel):
    initial_principal: float = Field(ge=0)
    monthly_contribution: float = Field(ge=0)
    annual_return_pct: float = Field(ge=0, le=50)
    years: int = Field(ge=1, le=40)
    inflation_adjusted: bool = False
    inflation_rate_pct: float = 5.5
    contribution_frequency: str = "monthly"  # monthly | weekly


class CardActionRequest(BaseModel):
    card_id: int
    action: str  # freeze | unfreeze | topup
    amount: float = 0.0


class VirtualCardCreate(BaseModel):
    network: str = "VISA"  # VISA | MASTERCARD | AMEX
    label: str
    last4: str = Field(min_length=4, max_length=4)
    expiry: str = "12/29"
    balance: float = Field(ge=0, default=50000.0)
    monthly_limit: float = Field(gt=0, default=100000.0)
    card_theme: str = "obsidian"


class TransferRequest(BaseModel):
    from_card_id: int
    to_label: str
    amount: float = Field(gt=0)


class AdvisorMessage(BaseModel):
    role: str
    content: str


class AdvisorChatRequest(BaseModel):
    message: str
    history: List[AdvisorMessage] = []
    active_page: str = "hub"


class ZenCoinsUpdate(BaseModel):
    delta: int
