import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar as CalIcon, AlertTriangle, Sparkles, X, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "../api/client";
import { BentoCard, SWISS_SPRING } from "../components/MotionPrimitives";

const GRANULARITIES = ["DAILY", "WEEKLY", "MONTHLY", "CATEGORY"];

export default function BudgetPage({ onOpenCopilot }) {
  const [data, setData] = useState(null);
  const [granularity, setGranularity] = useState("MONTHLY");
  const [selectedDay, setSelectedDay] = useState(null);
  const [smsText, setSmsText] = useState("Debited INR 1,450.00 at ZARA INDIA via UPI");
  const [smsResult, setSmsResult] = useState(null);
  const [newTxMerchant, setNewTxMerchant] = useState("");
  const [newTxAmt, setNewTxAmt] = useState("");
  const [uploadMsg, setUploadMsg] = useState("");

  const loadBudget = async () => {
    try {
      const res = await apiFetch(`/api/budget/overview?granularity=${granularity.toLowerCase()}`);
      setData(res);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadBudget();
  }, [granularity]);

  const handleParseSms = async (e) => {
    e.preventDefault();
    const res = await apiFetch("/api/budget/parse-sms", {
      method: "POST",
      body: JSON.stringify({ raw_text: smsText }),
    });
    setSmsResult(res);
  };

  const handleAddTx = async (e) => {
    e.preventDefault();
    if (!newTxMerchant || !newTxAmt) return;
    await apiFetch("/api/budget/transactions", {
      method: "POST",
      body: JSON.stringify({
        tx_date: selectedDay || new Date().toISOString().slice(0, 10),
        merchant: newTxMerchant,
        raw_description: newTxMerchant,
        amount: Number(newTxAmt),
        tx_type: "debit",
      }),
    });
    setNewTxMerchant("");
    setNewTxAmt("");
    loadBudget();
  };

  const handleDeleteTx = async (txId) => {
    await apiFetch(`/api/budget/transactions/${txId}`, { method: "DELETE" });
    loadBudget();
  };

  const handleClearAll = async () => {
    const res = await apiFetch("/api/budget/transactions/clear", { method: "DELETE" });
    setUploadMsg(`Cleared ${res.deleted_count} transactions. Your ledger is now clean.`);
    loadBudget();
  };

  // Build 31-day calendar grid for active month
  const dayMap = {};
  (data?.calendar_days || []).forEach((d) => {
    const dayNum = Number(d.date.split("-")[2]);
    dayMap[dayNum] = d;
  });

  const maxDayDebit = Math.max(1, ...(data?.calendar_days || []).map((d) => d.debit));
  const selectedDayTxs = (data?.transactions || []).filter((t) => t.tx_date === selectedDay);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-[12px]">
      {/* LEFT NARROW SIDEBAR */}
      <div className="lg:col-span-2 bg-[#FFFFFF] rounded-[20px] p-5 flex flex-col justify-between">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
            HOME — COMMAND HUB — BUDGETING
          </div>
          <h1 className="mt-3 font-display text-2xl tracking-[-0.04em] leading-tight">
            PREDICTIVE EXPENSE LEDGER
          </h1>
          <p className="mt-2.5 text-xs text-neutral-600 leading-relaxed">
            Interactive spend calendar, NLP SMS auto-categorizer (91.4% F1), and Isolation Forest anomaly detection.
          </p>

          <button
            type="button"
            onClick={() => setSelectedDay(new Date().toISOString().slice(0, 10))}
            className="mt-5 w-full py-2.5 px-3 rounded-full bg-[#FF3B00] text-white border border-[#0A0A0A] text-center text-[11px] font-mono font-bold uppercase hover:bg-[#0A0A0A] transition-colors flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            LOG TODAY&apos;S EXPENSE
          </button>
          <button
            type="button"
            onClick={handleClearAll}
            className="mt-2 w-full py-2 px-3 rounded-full border border-[#FF3B00] text-[#FF3B00] text-[10px] font-mono font-bold uppercase hover:bg-[#FF3B00] hover:text-white transition-colors"
          >
            CLEAR ALL EXPENSES
          </button>
          {uploadMsg && <div className="mt-2 text-[10px] font-mono text-[#FF3B00]">{uploadMsg}</div>}
        </div>

        <div className="mt-6 pt-4 border-t border-[#0A0A0A]/15 space-y-2">
          <div className="text-[10px] font-mono uppercase text-neutral-500">SAFE-TO-SPEND DAILY</div>
          <div className="font-display text-2xl text-[#FF3B00] tabular-nums">
            ₹{(data?.forecast?.safe_to_spend_daily ?? 0).toLocaleString("en-IN")}
          </div>
          <div className="text-[10px] font-mono text-neutral-600">
            {data?.forecast?.days_remaining ?? 15} days left in cycle
          </div>
        </div>
      </div>

      {/* CENTER HERO */}
      <div className="lg:col-span-7 flex flex-col gap-[12px]">
        {/* Granularity Pill Bar */}
        <div className="bg-[#FFFFFF] rounded-[20px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {GRANULARITIES.map((g) => (
              <button
                key={g}
                onClick={() => setGranularity(g)}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-mono font-bold border transition-colors ${
                  granularity === g
                    ? "bg-[#0A0A0A] text-white border-[#0A0A0A]"
                    : "border-[#0A0A0A]/25 hover:border-[#0A0A0A]"
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-3 py-1 rounded-full bg-[#F5D293] border border-[#0A0A0A] font-bold">
              SPENT: ₹{(data?.forecast?.spent_this_month ?? 0).toLocaleString("en-IN")}
            </span>
            <span className="px-3 py-1 rounded-full bg-[#0A0A0A] text-white font-bold">
              CAP: ₹{(data?.forecast?.monthly_budget_cap ?? 88000).toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {/* Warm Sand Calendar & Category Sheet */}
        <BentoCard
          layoutId="budget-card"
          className="bg-[#F5D293] text-[#0A0A0A] p-5 border border-[#0A0A0A] flex-1 space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#0A0A0A]">
            <span className="font-mono text-xs font-bold uppercase flex items-center gap-2">
              <CalIcon className="w-4 h-4" />
              INTERACTIVE EXPENSE CALENDAR ({data?.month || "CURRENT"})
            </span>
            <span className="text-[10px] font-mono">CLICK ANY DAY TO LOG OR INSPECT</span>
          </div>

          {/* 7-Column Calendar Matrix */}
          <div className="grid grid-cols-7 gap-1.5">
            {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => (
              <div key={d} className="text-center text-[10px] font-mono font-bold py-1">
                {d}
              </div>
            ))}
            {Array.from({ length: 30 }, (_, i) => i + 1).map((dayNum) => {
              const info = dayMap[dayNum];
              const debit = info?.debit || 0;
              const intensity = Math.min(100, Math.round((debit / maxDayDebit) * 100));
              const fullDate = info?.date || `${data?.month || "2026-12"}-${String(dayNum).padStart(2, "0")}`;
              return (
                <button
                  key={dayNum}
                  onClick={() => setSelectedDay(fullDate)}
                  className={`p-2 rounded-[10px] border border-[#0A0A0A] text-left transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[62px] ${
                    info?.has_anomaly
                      ? "bg-[#FF3B00] text-white"
                      : debit > 0
                      ? "bg-[#FFFFFF]"
                      : "bg-[#FFFFFF]/45"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="font-mono text-[11px] font-bold">{dayNum}</span>
                    {info?.count > 0 && (
                      <span className="text-[9px] font-mono px-1.5 rounded-full bg-[#0A0A0A] text-white">
                        {info.count}
                      </span>
                    )}
                  </div>
                  {debit > 0 && (
                    <div className="w-full space-y-1">
                      <div className="text-[10px] font-mono font-bold tabular-nums truncate">
                        ₹{Math.round(debit).toLocaleString("en-IN")}
                      </div>
                      <div className="w-full h-1 bg-black/15 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${info?.has_anomaly ? "bg-white" : "bg-[#FF3B00]"}`}
                          style={{ width: `${intensity}%` }}
                        />
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Category Breakdown Bars */}
          <div className="pt-4 border-t border-[#0A0A0A]">
            <div className="text-[10px] font-mono font-bold uppercase mb-2.5">
              CATEGORY SPEND BREAKDOWN
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(data?.category_breakdown || []).map((c) => {
                const pct = Math.min(100, Math.round((c.amount / Math.max(data?.forecast?.spent_this_month || 1, 1)) * 100));
                return (
                  <div key={c.category} className="bg-[#FFFFFF] border border-[#0A0A0A] rounded-[12px] p-3">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="font-bold">{c.category}</span>
                      <span className="tabular-nums">₹{c.amount.toLocaleString("en-IN")} ({pct}%)</span>
                    </div>
                    <div className="mt-1.5 w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                      <div className="h-full bg-[#0A0A0A]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </BentoCard>
      </div>

      {/* RIGHT STACK: NLP CATEGORIZER + ANOMALIES */}
      <div className="lg:col-span-3 flex flex-col gap-[12px]">
        <motion.div
          whileHover={{ y: -2 }}
          onClick={onOpenCopilot}
          className="bg-[#FF3B00] text-white rounded-[20px] p-5 cursor-pointer flex flex-col justify-between min-h-[150px]"
        >
          <div className="flex items-center justify-between">
            <span className="font-display text-lg">AI BUDGET AUDIT</span>
            <Sparkles className="w-5 h-5" />
          </div>
          <p className="text-xs text-white/90">
            Ask Copilot where to trim discretionary spend to hit your monthly savings target.
          </p>
          <div className="text-[11px] font-mono font-bold uppercase pt-2 border-t border-white/25">
            RUN LIVE AUDIT →
          </div>
        </motion.div>

        {/* NLP SMS Auto-Categorizer */}
        <div className="bg-[#FFFFFF] rounded-[20px] p-4 space-y-2.5">
          <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
            NLP BANK SMS AUTO-CATEGORIZER
          </div>
          <form onSubmit={handleParseSms} className="space-y-2">
            <textarea
              rows={2}
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              className="w-full p-2.5 rounded-[12px] border border-[#0A0A0A]/25 text-xs font-mono focus:outline-none focus:border-[#0A0A0A]"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-full bg-[#0A0A0A] text-white text-[11px] font-mono font-bold uppercase hover:bg-[#FF3B00] transition-colors"
            >
              CLASSIFY WITH ML
            </button>
          </form>
          {smsResult && (
            <div className="p-2.5 rounded-[12px] bg-[#F5D293] border border-[#0A0A0A] text-xs font-mono">
              Category: <b>{smsResult.predicted_category}</b> ({(smsResult.confidence * 100).toFixed(1)}%)
            </div>
          )}
        </div>

        {/* Isolation Forest Anomalies */}
        <div className="bg-[#FFFFFF] rounded-[20px] p-4 flex-1 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
              ISOLATION FOREST ANOMALIES
            </span>
            <AlertTriangle className="w-4 h-4 text-[#FF3B00]" />
          </div>
          <div className="space-y-2">
            {(data?.anomalies || []).slice(0, 4).map((a, idx) => (
              <div key={idx} className="p-2.5 rounded-[12px] border border-[#FF3B00] bg-[#FF3B00]/5 text-xs">
                <div className="flex justify-between font-mono font-bold">
                  <span>{a.merchant}</span>
                  <span className="text-[#FF3B00]">₹{a.amount.toLocaleString("en-IN")}</span>
                </div>
                <div className="text-[10px] text-neutral-600 mt-0.5">{a.reason}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SLIDE-OVER DAY DRAWER */}
      <AnimatePresence>
        {selectedDay && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedDay(null)}
              className="fixed inset-0 bg-black z-40"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={SWISS_SPRING}
              className="fixed top-3 right-3 bottom-3 w-[calc(100vw-24px)] sm:w-[400px] bg-[#FFFFFF] rounded-[20px] border-2 border-[#0A0A0A] z-50 p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#0A0A0A]">
                  <span className="font-display text-lg">LEDGER: {selectedDay}</span>
                  <button
                    onClick={() => setSelectedDay(null)}
                    className="w-8 h-8 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-4 space-y-2 max-h-[300px] overflow-y-auto">
                  {selectedDayTxs.length === 0 && (
                    <div className="text-xs font-mono text-neutral-500">No transactions recorded on this date.</div>
                  )}
                  {selectedDayTxs.map((t) => (
                    <div key={t.id} className="p-3 rounded-[12px] border border-[#0A0A0A]/20 text-xs flex items-center justify-between gap-2">
                      <div>
                        <div className="font-mono font-bold">{t.merchant}</div>
                        <div className="text-[10px] font-mono text-neutral-500 mt-0.5">
                          {t.category} • ML {(t.ml_confidence * 100).toFixed(0)}%
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-bold">₹{t.amount.toLocaleString("en-IN")}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteTx(t.id)}
                          title="Delete this expense"
                          className="text-neutral-400 hover:text-[#FF3B00] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAddTx} className="pt-4 border-t border-[#0A0A0A] space-y-2">
                <div className="text-[10px] font-mono uppercase font-bold">LOG NEW EXPENSE (AUTO-CATEGORIZED)</div>
                <input
                  type="text"
                  required
                  placeholder="Merchant (e.g. Blue Tokai Coffee)"
                  value={newTxMerchant}
                  onChange={(e) => setNewTxMerchant(e.target.value)}
                  className="w-full px-3 py-2 rounded-full border border-[#0A0A0A]/25 text-xs"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    required
                    placeholder="Amount (₹)"
                    value={newTxAmt}
                    onChange={(e) => setNewTxAmt(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-full border border-[#0A0A0A]/25 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-full bg-[#FF3B00] text-white text-xs font-mono font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> ADD
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
