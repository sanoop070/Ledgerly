import os
import random
from typing import Tuple, List
import joblib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.pipeline import Pipeline, FeatureUnion
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, f1_score

MODEL_PATH = os.path.join(os.path.dirname(__file__), "artifacts", "categorizer.joblib")

CATEGORY_TEMPLATES = {
    "Food & Dining": [
        "SWIGGY INSTAMART ORDER", "ZOMATO ONLINE FOOD", "BLUE TOKAI COFFEE ROASTERS",
        "THIRD WAVE COFFEE", "STARBUCKS INDIA", "DOMINOS PIZZA", "MCDONALDS INDIA",
        "BURMA BURMA DINING", "HALDIRAMS RESTAURANT", "CAFE COFFEE DAY", "BARBEQUE NATION",
        "SUBWAY SANDWICH", "KFC INDIA", "PIZZA HUT DELIVERY", "CHAAYOS TEA", "SOCIAL OFFLINE",
        "TOIT BREWPUB", "TRUFFLES BURGER", "BASKIN ROBBINS", "PVR FOOD COURT",
    ],
    "Clothes & Apparel": [
        "ZARA INDIA RETAIL", "UNIQLO INDIA", "H&M HENNES MAURITZ", "NIKE INDIA STORE",
        "ADIDAS ORIGINALS", "WESTSIDE TATA", "MYNTRA FASHION", "AJIO APPAREL",
        "MARKS AND SPENCER", "LEVIS STRAUSS STORE", "PUMA SPORTSWEAR", "FABINDIA APPAREL",
        "PANTALOONS FASHION", "RAYMOND SUITING", "ALLEN SOLLY", "DECATHLON APPAREL",
    ],
    "Groceries": [
        "ZEPTO MARKETPLACE", "BLINKIT GROCERY", "BIGBASKET SUPERMARKET", "DMART RETAIL",
        "RELIANCE FRESH", "NATURES BASKET", "SWIGGY INSTAMART GROCERY", "SPENCERS RETAIL",
        "MILKBASKET DAILY", "COUNTRY DELIGHT DAIRY", "MORE SUPERMARKET", "STAR BAZAAR",
        "ORGANIC INDIA STORE", "LICIOUS FRESH MEAT",
    ],
    "Transport": [
        "UBER INDIA TRIP", "OLA CABS MOBILITY", "BLUSMART ELECTRIC", "RAPIDO BIKE TAXI",
        "INDIANOIL PETROL PUMP", "BHARAT PETROLEUM FUEL", "HPCL FUEL STATION",
        "IRCTC RAILWAYS", "INDIGO AIRLINES", "VISTARA AIRWAYS", "METRO RAIL CARD",
        "FASTAG HIGHWAY TOLL", "SHELL FUEL STATION", "NAMMA YATRI AUTO",
    ],
    "Electronics & Gear": [
        "APPLE INDIA BKC", "AMAZON PAY ELECTRONICS", "CROMA RETAIL", "RELIANCE DIGITAL",
        "KEYCHRON MECHANICAL", "FLIPKART TECH", "VIJAY SALES", "LENOVO INDIA",
        "DELL EXCLUSIVE", "SONY CENTER", "BOSE AUDIO STORE", "LOGITECH GEAR",
        "CORSAIR HARDWARE", "SAMSUNG SMART PLAZA",
    ],
    "Health": [
        "APOLLO PHARMACY", "MEDPLUS PHARMACY", "PHARMEASY ORDER", "1MG HEALTHCARE",
        "CUREFIT CULT FIT", "GOLD GYM MEMBERSHIP", "FORTIS HOSPITAL", "MANIPAL CLINIC",
        "DR LAL PATHLABS", "THYROCARE DIAGNOSTICS", "LENSKART EYEWEAR", "PRACTO CONSULT",
    ],
    "Entertainment": [
        "BOOKMYSHOW PVR", "INOX MULTIPLEX", "NETFLIX INDIA", "SPOTIFY DUO",
        "STEAM VALVE GAMES", "PLAYSTATION STORE", "APPLE MUSIC", "YOUTUBE PREMIUM",
        "DISNEY HOTSTAR", "PRIME VIDEO", "NINTENDO ESHOP", "CONCERT TICKETS INSIDER",
    ],
    "Bills": [
        "BESCOM ELECTRICITY", "AIRTEL BROADBAND FIBER", "JIO FIBER POSTPAID",
        "TATA POWER BILL", "MAHANAGAR GAS", "APARTMENT RENT NEFT", "WATER BOARD BILL",
        "ICLOUD STORAGE", "AWS CLOUD SANDBOX", "HDFC CREDIT CARD BILL", "MUNICIPAL TAX",
    ],
}

PAYMENT_PREFIXES = [
    "Debited INR {amt} at {m} via UPI",
    "Paid INR {amt} to {m} via UPI",
    "Card txn INR {amt} {m}",
    "POS Debit INR {amt} {m}",
    "UPI/DR/{amt}/{m}/REF{ref}",
    "AutoPay INR {amt} {m}",
    "NEFT Debit INR {amt} {m}",
]


def generate_training_corpus(n_samples: int = 10400, seed: int = 42) -> Tuple[List[str], List[str]]:
    rng = random.Random(seed)
    texts, labels = [], []
    categories = list(CATEGORY_TEMPLATES.keys())
    per_cat = n_samples // len(categories)
    for cat in categories:
        merchants = CATEGORY_TEMPLATES[cat]
        for _ in range(per_cat):
            m = rng.choice(merchants)
            # Introduce slight realistic noise / abbreviation
            if rng.random() < 0.25:
                m = m.replace(" ", "")
            elif rng.random() < 0.20:
                m = m.split()[0] + " " + rng.choice(["BLR", "MUM", "DEL", "IND", "PAY"])
            tmpl = rng.choice(PAYMENT_PREFIXES)
            amt = f"{rng.randint(85, 18500)}.{rng.randint(0, 99):02d}"
            ref = rng.randint(100000, 999999)
            text = tmpl.format(amt=amt, m=m, ref=ref)
            texts.append(text)
            labels.append(cat)
    return texts, labels


class TransactionCategorizer:
    def __init__(self):
        self.pipeline: Pipeline | None = None
        self.eval_metrics: dict = {}

    def train_and_evaluate(self, save: bool = True) -> dict:
        texts, labels = generate_training_corpus(n_samples=10400, seed=42)
        X_train, X_test, y_train, y_test = train_test_split(
            texts, labels, test_size=0.2, random_state=42, stratify=labels
        )

        features = FeatureUnion([
            ("word_tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True)),
            ("char_tfidf", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=3, sublinear_tf=True)),
        ])
        base_clf = LinearSVC(C=1.2, random_state=42)
        calibrated = CalibratedClassifierCV(base_clf, cv=3, method="sigmoid")

        self.pipeline = Pipeline([
            ("features", features),
            ("clf", calibrated),
        ])
        self.pipeline.fit(X_train, y_train)
        preds = self.pipeline.predict(X_test)

        acc = float(accuracy_score(y_test, preds))
        macro_f1 = float(f1_score(y_test, preds, average="macro"))
        self.eval_metrics = {
            "model": "TF-IDF (Word+Char N-Gram) + Calibrated LinearSVC",
            "train_samples": len(X_train),
            "test_samples": len(X_test),
            "accuracy": round(acc, 4),
            "macro_f1": round(macro_f1, 4),
        }

        if save:
            os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
            joblib.dump({"pipeline": self.pipeline, "metrics": self.eval_metrics}, MODEL_PATH)
        return self.eval_metrics

    def load_or_train(self):
        if os.path.exists(MODEL_PATH):
            data = joblib.load(MODEL_PATH)
            self.pipeline = data["pipeline"]
            self.eval_metrics = data.get("metrics", {})
        else:
            self.train_and_evaluate(save=True)

    def predict(self, raw_text: str) -> Tuple[str, float]:
        if self.pipeline is None:
            self.load_or_train()
        probs = self.pipeline.predict_proba([raw_text])[0]
        idx = int(np.argmax(probs))
        category = str(self.pipeline.classes_[idx])
        confidence = float(probs[idx])
        return category, round(confidence, 4)


_categorizer_instance: TransactionCategorizer | None = None


def get_categorizer() -> TransactionCategorizer:
    global _categorizer_instance
    if _categorizer_instance is None:
        _categorizer_instance = TransactionCategorizer()
        _categorizer_instance.load_or_train()
    return _categorizer_instance
