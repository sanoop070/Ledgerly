from datetime import date, timedelta
from typing import List, Dict, Any
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_percentage_error


class CashFlowForecaster:
    """
    HistGradientBoostingRegressor for daily/monthly burn-rate forecasting
    and Safe-to-Spend allowance calculation.
    """

    def _build_features(self, df: pd.DataFrame) -> np.ndarray:
        day_of_week = df["date"].dt.dayofweek.values
        day_of_month = df["date"].dt.day.values
        is_weekend = (day_of_week >= 5).astype(float)
        sin_dow = np.sin(2 * np.pi * day_of_week / 7.0)
        cos_dow = np.cos(2 * np.pi * day_of_week / 7.0)
        payday_prox = np.exp(-np.minimum(day_of_month - 1, 31 - day_of_month) / 4.0)
        lag_1 = df["spend"].shift(1).fillna(df["spend"].mean()).values
        lag_7 = df["spend"].shift(7).fillna(df["spend"].mean()).values
        roll_7 = df["spend"].rolling(7, min_periods=1).mean().values
        return np.column_stack([sin_dow, cos_dow, is_weekend, day_of_month, payday_prox, lag_1, lag_7, roll_7])

    def forecast_month_burn(
        self,
        daily_spend_series: List[Dict[str, Any]],
        monthly_budget_cap: float,
    ) -> Dict[str, Any]:
        today = date.today()
        month_start = today.replace(day=1)
        days_in_month = 30

        # Aggregate historical daily spend
        by_day: Dict[date, float] = {}
        for row in daily_spend_series:
            d = row["tx_date"]
            if isinstance(d, str):
                d = date.fromisoformat(d)
            by_day[d] = by_day.get(d, 0.0) + float(row["amount"])

        # Build continuous daily series over last 90 days
        dates = [today - timedelta(days=i) for i in range(89, -1, -1)]
        df = pd.DataFrame({
            "date": pd.to_datetime(dates),
            "spend": [by_day.get(d, 0.0) for d in dates],
        })

        spent_this_month = sum(v for d, v in by_day.items() if d >= month_start)
        days_elapsed = max((today - month_start).days + 1, 1)
        remaining_days = max(days_in_month - days_elapsed, 1)

        if len(df) >= 20 and df["spend"].sum() > 0:
            X = self._build_features(df)
            y = df["spend"].values
            model = HistGradientBoostingRegressor(max_iter=120, max_depth=4, learning_rate=0.06, random_state=42)
            model.fit(X[:-1], y[1:])
            last_feat = X[-1:].copy()
            predicted_daily = max(float(model.predict(last_feat)[0]), 0.0)
            # Blend model prediction with observed monthly run-rate for stability
            observed_daily = spent_this_month / days_elapsed
            projected_daily = 0.55 * predicted_daily + 0.45 * observed_daily
        else:
            projected_daily = spent_this_month / days_elapsed

        projected_month_total = spent_this_month + projected_daily * remaining_days
        remaining_budget = max(monthly_budget_cap - spent_this_month, 0.0)
        safe_to_spend_daily = remaining_budget / remaining_days

        return {
            "spent_this_month": round(spent_this_month, 2),
            "monthly_budget_cap": round(monthly_budget_cap, 2),
            "projected_month_total": round(projected_month_total, 2),
            "projected_daily_burn": round(projected_daily, 2),
            "safe_to_spend_daily": round(safe_to_spend_daily, 2),
            "days_remaining": remaining_days,
            "on_track": projected_month_total <= monthly_budget_cap,
        }

    def evaluate_benchmark(self, seed: int = 42) -> Dict[str, Any]:
        rng = np.random.default_rng(seed)
        n_days = 365
        dates = pd.date_range("2025-01-01", periods=n_days, freq="D")
        dow = dates.dayofweek.values
        dom = dates.day.values

        # Realistic structured daily cashflow signal (weekend + payday + weekly rhythm)
        base = 1850.0 + 420.0 * (dow >= 5) + 680.0 * np.exp(-np.minimum(dom - 1, 31 - dom) / 4.0)
        seasonal = 180.0 * np.sin(2 * np.pi * np.arange(n_days) / 30.0)
        noise = rng.normal(0, 110.0, size=n_days)
        spend = np.maximum(200.0, base + seasonal + noise)

        df = pd.DataFrame({"date": dates, "spend": spend})
        X = self._build_features(df)
        y = df["spend"].values

        split = int(n_days * 0.8)
        X_train, y_train = X[:split - 1], y[1:split]
        X_test, y_test = X[split - 1:-1], y[split:]

        model = HistGradientBoostingRegressor(max_iter=150, max_depth=4, learning_rate=0.05, random_state=42)
        model.fit(X_train, y_train)
        preds = model.predict(X_test)

        mape = float(mean_absolute_percentage_error(y_test, preds))
        accuracy_1_minus_mape = max(0.0, 1.0 - mape)
        return {
            "model": "HistGradientBoostingRegressor (Lag + Cyclical + Payday)",
            "train_days": len(X_train),
            "test_days": len(X_test),
            "mape": round(mape, 4),
            "accuracy": round(accuracy_1_minus_mape, 4),
        }
