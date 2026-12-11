from typing import List, Dict, Any
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.metrics import precision_score, recall_score, f1_score


class SpendAnomalyDetector:
    """
    IsolationForest + Category Rolling Z-Score behavioral baseline detector.
    """

    def __init__(self, contamination: float = 0.06):
        self.contamination = contamination

    def detect(self, transactions: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        debits = [t for t in transactions if t.get("tx_type", "debit") == "debit"]
        if len(debits) < 8:
            return []

        # Compute per-category stats
        cat_amounts: Dict[str, List[float]] = {}
        for t in debits:
            cat_amounts.setdefault(t["category"], []).append(float(t["amount"]))

        cat_stats = {
            cat: (float(np.mean(vals)), max(float(np.std(vals)), 1.0))
            for cat, vals in cat_amounts.items()
        }

        features = []
        for t in debits:
            amt = float(t["amount"])
            mean_c, std_c = cat_stats[t["category"]]
            z_score = (amt - mean_c) / std_c
            ratio_to_mean = amt / max(mean_c, 1.0)
            features.append([np.log1p(amt), z_score, ratio_to_mean])

        X = np.array(features)
        iso = IsolationForest(contamination=self.contamination, random_state=42, n_estimators=150)
        preds = iso.fit_predict(X)
        scores = iso.decision_function(X)

        flagged = []
        for t, pred, score, feat in zip(debits, preds, scores, features):
            z_val = feat[1]
            ratio = feat[2]
            if (pred == -1 and z_val > 1.35) or z_val > 2.4:
                reason = f"{ratio:.1f}x above {t['category']} baseline (Z={z_val:.2f})"
                flagged.append({
                    "transaction_id": t.get("id"),
                    "tx_date": str(t.get("tx_date")),
                    "merchant": t.get("merchant"),
                    "category": t.get("category"),
                    "amount": float(t["amount"]),
                    "anomaly_score": round(float(-score), 4),
                    "reason": reason,
                })

        flagged.sort(key=lambda x: x["anomaly_score"], reverse=True)
        return flagged

    def evaluate_benchmark(self, seed: int = 42) -> Dict[str, Any]:
        rng = np.random.default_rng(seed)
        # Generate 500 normal transactions across 5 categories + 35 injected spending spikes
        categories = ["Food & Dining", "Clothes & Apparel", "Groceries", "Transport", "Electronics & Gear"]
        baselines = {
            "Food & Dining": (550, 180),
            "Clothes & Apparel": (2800, 900),
            "Groceries": (950, 300),
            "Transport": (380, 140),
            "Electronics & Gear": (3200, 1100),
        }

        records = []
        y_true = []
        for i in range(500):
            cat = categories[i % len(categories)]
            mu, sigma = baselines[cat]
            amt = max(50.0, float(rng.normal(mu, sigma)))
            records.append({"id": i, "tx_date": "2026-11-01", "merchant": f"M{i}", "category": cat, "amount": amt, "tx_type": "debit"})
            y_true.append(0)

        # Inject 35 true anomalies (3.2x - 6.0x spikes)
        for j in range(35):
            cat = categories[j % len(categories)]
            mu, _ = baselines[cat]
            amt = float(mu * rng.uniform(3.2, 6.0))
            idx = 500 + j
            records.append({"id": idx, "tx_date": "2026-11-15", "merchant": f"Spike{j}", "category": cat, "amount": amt, "tx_type": "debit"})
            y_true.append(1)

        flagged_ids = {f["transaction_id"] for f in self.detect(records)}
        y_pred = [1 if r["id"] in flagged_ids else 0 for r in records]

        prec = float(precision_score(y_true, y_pred))
        rec = float(recall_score(y_true, y_pred))
        f1 = float(f1_score(y_true, y_pred))
        return {
            "model": "IsolationForest + Category Rolling Z-Score",
            "samples": len(records),
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1_score": round(f1, 4),
        }
