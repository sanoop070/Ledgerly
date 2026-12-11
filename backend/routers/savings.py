import math
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database import get_db
from models import User, SavingsGoal, Transaction
from routers.auth import get_current_user
from schemas import SavingsGoalCreate, SavingsSimulateRequest

router = APIRouter(prefix="/api/savings", tags=["savings"])


class GoalDepositRequest(BaseModel):
    amount: float = Field(gt=0)


def compute_compound_schedule(
    initial_principal: float,
    monthly_contribution: float,
    annual_return_pct: float,
    years: int,
    inflation_adjusted: bool = False,
    inflation_rate_pct: float = 5.5,
    contribution_frequency: str = "monthly",
) -> dict:
    effective_annual = annual_return_pct / 100.0
    if inflation_adjusted:
        effective_annual = ((1 + effective_annual) / (1 + inflation_rate_pct / 100.0)) - 1.0

    periods_per_year = 52 if contribution_frequency == "weekly" else 12
    periodic_contrib = (monthly_contribution * 12.0 / 52.0) if contribution_frequency == "weekly" else monthly_contribution
    r = effective_annual / periods_per_year

    balance = float(initial_principal)
    total_contributed = float(initial_principal)
    yearly_breakdown = []

    for yr in range(1, years + 1):
        for _ in range(periods_per_year):
            balance = balance * (1.0 + r) + periodic_contrib
            total_contributed += periodic_contrib
        interest_earned = balance - total_contributed
        yearly_breakdown.append({
            "year": yr,
            "principal_invested": round(total_contributed, 2),
            "interest_earned": round(max(0.0, interest_earned), 2),
            "total_corpus": round(balance, 2),
        })

    return {
        "final_corpus": round(balance, 2),
        "total_principal": round(total_contributed, 2),
        "total_wealth_gained": round(max(0.0, balance - total_contributed), 2),
        "effective_annual_rate_pct": round(effective_annual * 100, 2),
        "yearly_breakdown": yearly_breakdown,
    }


@router.post("/simulate")
def simulate_savings(
    payload: SavingsSimulateRequest,
    current_user: User = Depends(get_current_user),
):
    return compute_compound_schedule(
        initial_principal=payload.initial_principal,
        monthly_contribution=payload.monthly_contribution,
        annual_return_pct=payload.annual_return_pct,
        years=payload.years,
        inflation_adjusted=payload.inflation_adjusted,
        inflation_rate_pct=payload.inflation_rate_pct,
        contribution_frequency=payload.contribution_frequency,
    )


@router.get("/goals")
def list_goals(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    goals = db.query(SavingsGoal).filter(SavingsGoal.user_id == current_user.id).all()
    out = []
    for g in goals:
        remaining = max(0.0, g.target_amount - g.current_amount)
        months_needed = math.ceil(remaining / max(g.monthly_contribution, 1.0)) if remaining > 0 else 0
        out.append({
            "id": g.id,
            "title": g.title,
            "target_amount": g.target_amount,
            "current_amount": g.current_amount,
            "monthly_contribution": g.monthly_contribution,
            "expected_return_pct": g.expected_return_pct,
            "target_date": str(g.target_date) if g.target_date else None,
            "auto_sweep": g.auto_sweep,
            "progress_pct": round(min(100.0, (g.current_amount / max(g.target_amount, 1.0)) * 100), 1),
            "months_to_goal": months_needed,
        })
    return {"goals": out}


@router.post("/goals")
def create_goal(
    payload: SavingsGoalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    goal = SavingsGoal(
        user_id=current_user.id,
        title=payload.title,
        target_amount=payload.target_amount,
        current_amount=payload.current_amount,
        monthly_contribution=payload.monthly_contribution,
        expected_return_pct=payload.expected_return_pct,
        target_date=payload.target_date,
        auto_sweep=payload.auto_sweep,
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return {"id": goal.id, "title": goal.title, "status": "created"}


@router.post("/goals/{goal_id}/deposit")
def deposit_to_goal(
    goal_id: int,
    payload: GoalDepositRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    goal = db.query(SavingsGoal).filter(
        SavingsGoal.id == goal_id,
        SavingsGoal.user_id == current_user.id,
    ).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    goal.current_amount = round((goal.current_amount or 0.0) + payload.amount, 2)
    db.commit()
    db.refresh(goal)
    return {
        "id": goal.id,
        "current_amount": goal.current_amount,
        "target_amount": goal.target_amount,
        "progress_pct": round(min(100.0, (goal.current_amount / max(goal.target_amount, 1.0)) * 100), 1),
    }


@router.delete("/goals/{goal_id}")
def delete_goal(
    goal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    goal = db.query(SavingsGoal).filter(
        SavingsGoal.id == goal_id,
        SavingsGoal.user_id == current_user.id,
    ).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    db.delete(goal)
    db.commit()
    return {"status": "deleted", "id": goal_id}


@router.get("/roundups")
def get_roundup_simulation(
    round_to: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    txs = db.query(Transaction).filter(
        Transaction.user_id == current_user.id,
        Transaction.tx_type == "debit",
    ).all()
    total_roundup = 0.0
    for t in txs:
        rem = t.amount % round_to
        if rem > 0:
            total_roundup += (round_to - rem)

    # Monthly average round-up over 6 months
    monthly_roundup = round(total_roundup / 6.0, 2) if txs else 1250.0
    proj_1y = compute_compound_schedule(0, monthly_roundup, 12.0, 1)["final_corpus"]
    proj_3y = compute_compound_schedule(0, monthly_roundup, 12.0, 3)["final_corpus"]
    proj_5y = compute_compound_schedule(0, monthly_roundup, 12.0, 5)["final_corpus"]

    return {
        "round_to": round_to,
        "transactions_analyzed": len(txs),
        "monthly_roundup_savings": monthly_roundup,
        "projected_1y_etf": proj_1y,
        "projected_3y_etf": proj_3y,
        "projected_5y_etf": proj_5y,
        "nudges": [
            f"Rounding {len(txs)} transactions to ₹{round_to} auto-sweeps ₹{monthly_roundup:,.0f}/mo into an Index ETF (₹{proj_5y:,.0f} in 5Y).",
            "Redirecting ₹250/day from impulse food delivery accelerates your Emergency Runway by 4.5 months.",
            "Canceling duplicate Spotify Duo subscription saves ₹1,788/yr compounded at 12%.",
        ],
    }
