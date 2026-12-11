import json
import numpy as np
from ml.categorizer import TransactionCategorizer
from ml.anomaly import SpendAnomalyDetector
from ml.forecaster import CashFlowForecaster
from ml.stock_alpha import StockAlphaRanker


def run_all_benchmarks() -> dict:
    categorizer = TransactionCategorizer()
    cat_metrics = categorizer.train_and_evaluate(save=True)

    anomaly = SpendAnomalyDetector()
    anom_metrics = anomaly.evaluate_benchmark()

    forecaster = CashFlowForecaster()
    fc_metrics = forecaster.evaluate_benchmark()

    ranker = StockAlphaRanker()
    stock_metrics = ranker.train_and_evaluate(save=True)

    core_scores = [
        cat_metrics["accuracy"],
        anom_metrics["f1_score"],
        fc_metrics["accuracy"],
        stock_metrics["roc_auc"],
    ]
    mean_accuracy = round(float(np.mean(core_scores)), 4)

    report = {
        "categorizer": cat_metrics,
        "anomaly_detector": anom_metrics,
        "cashflow_forecaster": fc_metrics,
        "stock_alpha_ranker": stock_metrics,
        "mean_ml_score": mean_accuracy,
    }
    return report


if __name__ == "__main__":
    result = run_all_benchmarks()
    print(json.dumps(result, indent=2))
