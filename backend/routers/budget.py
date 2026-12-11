import csv
import io
from datetime import date, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, UploadFile, File, Query, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import User, Transaction
from routers.auth import get_current_user
from schemas import TransactionCreate, TransactionOut, ParseSMSRequest
from ml.categorizer import get_categorizer
from ml.anomaly import SpendAnomalyDetector
from ml.forecaster import CashFlowForecaster

router = APIRouter(prefix="/api/budget", tags=["budget"])


@router.get("/overview")
def get_budget_overview(
    month: Optional[str] = Query(default=None, description="YYYY-MM"),
    granularity: str = Query(default="monthly", description="daily|weekly|monthly|category"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    txs = (
        db.query(Transaction)
        .filter(Transaction.user_id == current_user.id)
        .order_by(Transaction.tx_date.desc(), Transaction.id.desc())
        .all()
    )

    today = date.today()
    if month:
        y, m = map(int, month.split("-"))
        target_start = date(y, m, 1)
    else:
        target_start = today.replace(day=1)

    if target_start.month == 12:
        target_end = date(target_start.year + 1, 1, 1)
    else:
        target_end = date(target_start.year, target_start.month + 1, 1)

    month_txs = [t for t in txs if target_start <= t.tx_date < target_end]

    # Daily calendar map
    calendar_days = {}
    for t in month_txs:
        d_str = str(t.tx_date)
        if d_str not in calendar_days:
            calendar_days[d_str] = {"date": d_str, "debit": 0.0, "credit": 0.0, "count": 0, "has_anomaly": False}
        if t.tx_type == "debit":
            calendar_days[d_str]["debit"] += t.amount
        else:
            calendar_days[d_str]["credit"] += t.amount
        calendar_days[d_str]["count"] += 1
        if t.is_anomaly:
            calendar_days[d_str]["has_anomaly"] = True

    # Category breakdown
    category_totals = {}
    for t in month_txs:
        if t.tx_type == "debit":
            category_totals[t.category] = category_totals.get(t.category, 0.0) + t.amount

    # Run ML Anomaly Detector on all user transactions
    tx_dicts = [
        {
            "id": t.id,
            "tx_date": t.tx_date,
            "merchant": t.merchant,
            "category": t.category,
            "amount": t.amount,
            "tx_type": t.tx_type,
        }
        for t in txs
    ]
    detector = SpendAnomalyDetector()
    anomalies = detector.detect(tx_dicts)

    # Run ML Cash-Flow Forecaster
    forecaster = CashFlowForecaster()
    daily_debits = [
        {"tx_date": t.tx_date, "amount": t.amount}
        for t in txs if t.tx_type == "debit"
    ]
    forecast = forecaster.forecast_month_burn(daily_debits, current_user.monthly_budget_cap)

    # Weekly series for chart
    weekly_series = []
    for w in range(4):
        w_start = target_start + timedelta(days=w * 7)
        w_end = w_start + timedelta(days=7)
        w_spend = sum(t.amount for t in month_txs if t.tx_type == "debit" and w_start <= t.tx_date < w_end)
        weekly_series.append({"label": f"W{w + 1}", "spend": round(w_spend, 2), "cap": round(current_user.monthly_budget_cap / 4, 2)})

    return {
        "month": target_start.strftime("%Y-%m"),
        "granularity": granularity,
        "forecast": forecast,
        "anomalies": anomalies[:8],
        "calendar_days": list(calendar_days.values()),
        "weekly_series": weekly_series,
        "category_breakdown": [
            {"category": k, "amount": round(v, 2)}
            for k, v in sorted(category_totals.items(), key=lambda x: x[1], reverse=True)
        ],
        "transactions": [TransactionOut.model_validate(t).model_dump() for t in month_txs[:100]],
    }


@router.post("/transactions", response_model=TransactionOut)
def add_transaction(
    payload: TransactionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    categorizer = get_categorizer()
    raw = payload.raw_description or payload.merchant
    if payload.category:
        cat = payload.category
        conf = 1.0
    else:
        cat, conf = categorizer.predict(raw)

    tx = Transaction(
        user_id=current_user.id,
        tx_date=payload.tx_date,
        merchant=payload.merchant,
        raw_description=raw,
        category=cat,
        tx_type=payload.tx_type,
        amount=payload.amount,
        payment_method=payload.payment_method,
        ml_confidence=conf,
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx


@router.post("/parse-sms")
def parse_sms_or_upi(
    payload: ParseSMSRequest,
    current_user: User = Depends(get_current_user),
):
    categorizer = get_categorizer()
    category, confidence = categorizer.predict(payload.raw_text)
    return {
        "raw_text": payload.raw_text,
        "predicted_category": category,
        "confidence": confidence,
    }


@router.post("/upload-csv")
async def upload_csv_statement(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    content = (await file.read()).decode("utf-8", errors="ignore")
    reader = csv.DictReader(io.StringIO(content))
    categorizer = get_categorizer()
    imported = 0
    for row in reader:
        desc = row.get("description") or row.get("merchant") or row.get("narration") or "Bank Transaction"
        amt_raw = row.get("amount") or row.get("debit") or "0"
        try:
            amt = abs(float(str(amt_raw).replace(",", "").strip()))
        except ValueError:
            continue
        if amt <= 0:
            continue
        cat, conf = categorizer.predict(desc)
        tx_date_str = row.get("date") or str(date.today())
        try:
            d = date.fromisoformat(tx_date_str[:10])
        except ValueError:
            d = date.today()
        tx = Transaction(
            user_id=current_user.id,
            tx_date=d,
            merchant=desc[:60],
            raw_description=desc,
            category=cat,
            tx_type="debit",
            amount=amt,
            payment_method="CSV Import",
            ml_confidence=conf,
        )
        db.add(tx)
        imported += 1
    db.commit()
    return {"imported_count": imported}


@router.delete("/transactions/clear")
def clear_user_transactions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = db.query(Transaction).filter(Transaction.user_id == current_user.id).delete()
    db.commit()
    return {"deleted_count": deleted}


@router.delete("/transactions/{tx_id}")
def delete_single_transaction(
    tx_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tx = db.query(Transaction).filter(
        Transaction.id == tx_id,
        Transaction.user_id == current_user.id,
    ).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    db.delete(tx)
    db.commit()
    return {"status": "deleted", "id": tx_id}
