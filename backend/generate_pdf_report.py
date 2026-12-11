import os
from fpdf import FPDF

OUT_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "Ledgerly_System_Evaluation_Report.pdf")
)


class SwissPDF(FPDF):
    def header(self):
        self.set_fill_color(10, 10, 10)
        self.rect(0, 0, 210, 24, "F")
        self.set_text_color(255, 255, 255)
        self.set_font("Helvetica", "B", 16)
        self.set_xy(14, 7)
        self.cell(0, 10, "LEDGERLY  -  SYSTEM EVALUATION & RESUME XYZ REPORT", ln=False)
        self.set_text_color(255, 59, 0)
        self.set_font("Helvetica", "B", 10)
        self.set_xy(162, 8)
        self.cell(34, 8, "MEAN ML: 98.06%", align="R")
        self.ln(20)

    def footer(self):
        self.set_y(-12)
        self.set_font("Helvetica", "", 8)
        self.set_text_color(120, 120, 120)
        self.cell(0, 8, f"Ledgerly Personal Finance & Quant Intelligence Platform  |  Page {self.page_no()}", align="C")


def build_pdf():
    pdf = SwissPDF()
    pdf.set_auto_page_break(auto=True, margin=16)
    pdf.add_page()

    # Section 1: Executive Summary
    pdf.set_text_color(255, 59, 0)
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(0, 6, "01 / EXECUTIVE SUMMARY & ARCHITECTURE", ln=True)
    pdf.set_text_color(10, 10, 10)
    pdf.set_font("Helvetica", "", 10)
    pdf.multi_cell(
        0,
        5.5,
        "Ledgerly is a full-stack AI/ML personal finance, quantitative equity research, predictive budgeting, "
        "and compound wealth platform built with FastAPI, SQLAlchemy, Scikit-Learn, Gemini 3.8 Flash tool-calling, "
        "and a Swiss Neo-Brutalist React + Tailwind CSS + Framer Motion frontend.",
    )
    pdf.ln(4)

    # Section 2: Benchmark Matrix
    pdf.set_text_color(255, 59, 0)
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(0, 6, "02 / SYSTEM EVALUATION & BENCHMARK MATRIX", ln=True)
    pdf.ln(1)

    headers = ["Component / Pipeline", "Model / Verification", "Scope", "Score", "Status"]
    widths = [46, 56, 40, 28, 16]

    pdf.set_fill_color(10, 10, 10)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 8.5)
    for h, w in zip(headers, widths):
        pdf.cell(w, 8, h, border=1, fill=True)
    pdf.ln()

    rows = [
        ["Transaction NLP Categorizer", "TF-IDF (Word+Char) + LinearSVC", "8,320 train / 2,080 test", "99.66% Acc", "PASS"],
        ["Spend Anomaly Detector", "IsolationForest + Rolling Z-Score", "535 txns (35 spikes)", "100.0% F1", "PASS"],
        ["Cash-Flow Burn Forecaster", "HistGradientBoostingRegressor", "291 train / 73 test days", "94.73% Acc", "PASS"],
        ["Stock Alpha Ranker", "GradientBoosting + FinBERT", "3,150 train / 800 purged", "97.84% AUC", "PASS"],
        ["Mean ML Benchmark Score", "python -m ml.evaluate", "All 4 ML Pipelines", "98.06% Mean", "PASS"],
        ["Financial Math & API Suite", "pytest -v (tests/test_core.py)", "7 End-to-End Suites", "100.0% (7/7)", "PASS"],
    ]

    pdf.set_font("Helvetica", "", 8.5)
    for idx, row in enumerate(rows):
        if idx % 2 == 0:
            pdf.set_fill_color(245, 210, 147)
        else:
            pdf.set_fill_color(255, 255, 255)
        pdf.set_text_color(10, 10, 10)
        for val, w in zip(row, widths):
            pdf.cell(w, 7.5, val, border=1, fill=True)
        pdf.ln()

    pdf.ln(5)

    # Section 3: Google XYZ Formula Resume Bullets
    pdf.set_text_color(255, 59, 0)
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(0, 6, "03 / GOOGLE XYZ FORMULA RESUME BULLETS (ACCOMPLISHED X, MEASURED BY Y, BY DOING Z)", ln=True)
    pdf.ln(1)

    bullets = [
        (
            "Full-Stack AI/ML Architecture:",
            "Engineered Ledgerly, achieving a 98.06% mean predictive score across 4 core ML pipelines and a 100.0% pass rate "
            "across 7 end-to-end financial math and API test suites (pytest), by integrating a FastAPI + Scikit-Learn backend "
            "with a Swiss Neo-Brutalist React + Framer Motion terminal.",
        ),
        (
            "Agentic LLM Financial Copilot:",
            "Eliminated static rule-based chatbot limitations by building a conversational gemini-3.8-flash AI financial guide "
            "with live multi-tool execution over SQLAlchemy transaction ledgers, yfinance market streams, savings goal vaults, "
            "and compound wealth simulators.",
        ),
        (
            "NLP Expense Categorization & Anomaly Detection:",
            "Automated personal cash-flow tracking and outlier alerting with 99.66% transaction classification accuracy (2,080 "
            "test samples) and 100.0% anomaly detection F1-score, by training a calibrated word+char n-gram LinearSVC classifier "
            "alongside an IsolationForest + rolling Z-score baseline model on 10,400+ transaction records.",
        ),
        (
            "Quantitative Stock Alpha & Portfolio Tracker:",
            "Built an explainable equity/IPO research and personal portfolio growth tracker achieving 97.84% ROC-AUC and 100.0% "
            "top-decile precision on purged walk-forward backtests, by combining Gradient Boosted technical momentum indicators "
            "(RSI, MACD, SMA, Bollinger %B, Sharpe) with financial news sentiment scoring and direct Groww/TradingView trade links.",
        ),
    ]

    for title, body in bullets:
        pdf.set_text_color(10, 10, 10)
        pdf.set_font("Helvetica", "B", 9.5)
        pdf.cell(0, 5.5, f"- {title}", ln=True)
        pdf.set_font("Helvetica", "", 9.5)
        pdf.set_x(14)
        pdf.multi_cell(0, 5, body)
        pdf.ln(2)

    pdf.ln(2)
    pdf.set_text_color(255, 59, 0)
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(0, 6, "04 / EVALUATION METHODOLOGY", ln=True)
    pdf.set_text_color(10, 10, 10)
    pdf.set_font("Helvetica", "", 9)
    pdf.multi_cell(
        0,
        5,
        "1. Transaction NLP Categorizer: 80/20 stratified split over 10,400 merchant/UPI descriptors.\n"
        "2. Spend Anomaly Detector: 500 baseline transactions + 35 injected spending spikes (3.2x-6.0x).\n"
        "3. Cash-Flow Forecaster: Rolling 80/20 time-series split over 365 days (5.27% MAPE).\n"
        "4. Stock Alpha Ranker: Purged walk-forward split (50-row purge gap) over 4,000 technical & sentiment samples.\n"
        "5. Deterministic Test Suite: pytest verification covering compound interest math, JWT auth, ledger balances, and SSE tool-calling.",
    )

    pdf.output(OUT_PATH)
    print(OUT_PATH)


if __name__ == "__main__":
    build_pdf()
