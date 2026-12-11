import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { PiggyBank, Sparkles, Plus, Zap, Trash2 } from "lucide-react";
import { apiFetch } from "../api/client";
import { BentoCard, AnimatedNumber } from "../components/MotionPrimitives";

export default function SavingsPage({ onOpenCopilot }) {
  const [initial, setInitial] = useState(100000);
  const [monthly, setMonthly] = useState(20000);
  const [rate, setRate] = useState(12.5);
  const [years, setYears] = useState(10);
  const [inflationAdj, setInflationAdj] = useState(false);
  const [freq, setFreq] = useState("monthly");
  const [sim, setSim] = useState(null);
  const [goals, setGoals] = useState([]);
  const [roundups, setRoundups] = useState(null);
  const [newGoalTitle, setNewGoalTitle] = useState("");
  const [newGoalTarget, setNewGoalTarget] = useState("");
  const [newGoalInitial, setNewGoalInitial] = useState("");
  const [depositInputs, setDepositInputs] = useState({});

  useEffect(() => {
    apiFetch("/api/savings/simulate", {
      method: "POST",
      body: JSON.stringify({
        initial_principal: Number(initial),
        monthly_contribution: Number(monthly),
        annual_return_pct: Number(rate),
        years: Number(years),
        inflation_adjusted: inflationAdj,
        contribution_frequency: freq,
      }),
    })
      .then(setSim)
      .catch(() => {});
  }, [initial, monthly, rate, years, inflationAdj, freq]);

  const loadMeta = () => {
    apiFetch("/api/savings/goals").then((r) => setGoals(r.goals || [])).catch(() => {});
    apiFetch("/api/savings/roundups").then(setRoundups).catch(() => {});
  };

  useEffect(() => {
    loadMeta();
  }, []);

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    if (!newGoalTitle || !newGoalTarget) return;
    await apiFetch("/api/savings/goals", {
      method: "POST",
      body: JSON.stringify({
        title: newGoalTitle,
        target_amount: Number(newGoalTarget),
        current_amount: Number(newGoalInitial) || 0,
        monthly_contribution: 10000,
      }),
    });
    setNewGoalTitle("");
    setNewGoalTarget("");
    setNewGoalInitial("");
    loadMeta();
  };

  const handleDepositGoal = async (goalId) => {
    const amt = Number(depositInputs[goalId]);
    if (!amt || amt <= 0) return;
    await apiFetch(`/api/savings/goals/${goalId}/deposit`, {
      method: "POST",
      body: JSON.stringify({ amount: amt }),
    });
    setDepositInputs((prev) => ({ ...prev, [goalId]: "" }));
    loadMeta();
  };

  const handleDeleteGoal = async (goalId) => {
    await apiFetch(`/api/savings/goals/${goalId}`, { method: "DELETE" });
    loadMeta();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-[12px]">
      {/* LEFT NARROW SIDEBAR */}
      <div className="lg:col-span-2 bg-[#FFFFFF] rounded-[20px] p-5 flex flex-col justify-between">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
            HOME — COMMAND HUB — SAVINGS
          </div>
          <h1 className="mt-3 font-display text-2xl tracking-[-0.04em] leading-tight">
            COMPOUND WEALTH ARCHITECT
          </h1>
          <p className="mt-2.5 text-xs text-neutral-600 leading-relaxed">
            Interactive What-If SIP compounding, inflation-adjusted projections, goal vaults, and round-up ETF sweeps.
          </p>
        </div>

        <form onSubmit={handleCreateGoal} className="mt-6 pt-4 border-t border-[#0A0A0A]/15 space-y-2">
          <div className="text-[10px] font-mono uppercase font-bold">NEW SAVINGS BUCKET</div>
          <input
            type="text"
            placeholder="Goal Title"
            value={newGoalTitle}
            onChange={(e) => setNewGoalTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-full border border-[#0A0A0A]/25 text-xs"
          />
          <input
            type="number"
            placeholder="Target ₹ (e.g. 50000)"
            value={newGoalTarget}
            onChange={(e) => setNewGoalTarget(e.target.value)}
            className="w-full px-3 py-2 rounded-full border border-[#0A0A0A]/25 text-xs font-mono"
          />
          <input
            type="number"
            placeholder="Already Saved ₹ (optional)"
            value={newGoalInitial}
            onChange={(e) => setNewGoalInitial(e.target.value)}
            className="w-full px-3 py-2 rounded-full border border-[#0A0A0A]/25 text-xs font-mono"
          />
          <button
            type="submit"
            className="w-full py-2 rounded-full bg-[#0A0A0A] text-white text-[11px] font-mono font-bold uppercase flex items-center justify-center gap-1 hover:bg-[#FF3B00] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> CREATE VAULT
          </button>
        </form>
      </div>

      {/* CENTER HERO */}
      <div className="lg:col-span-7 flex flex-col gap-[12px]">
        {/* Controls Bar */}
        <div className="bg-[#FFFFFF] rounded-[20px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {["monthly", "weekly"].map((f) => (
              <button
                key={f}
                onClick={() => setFreq(f)}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-mono font-bold uppercase border ${
                  freq === f ? "bg-[#0A0A0A] text-white border-[#0A0A0A]" : "border-[#0A0A0A]/25"
                }`}
              >
                {f} SIP
              </button>
            ))}
            <button
              onClick={() => setInflationAdj((v) => !v)}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-mono font-bold uppercase border ${
                inflationAdj ? "bg-[#FF3B00] text-white border-[#0A0A0A]" : "border-[#0A0A0A]/25"
              }`}
            >
              INFLATION ADJ: {inflationAdj ? "ON (5.5%)" : "OFF"}
            </button>
          </div>

          <div className="font-mono font-bold text-lg tabular-nums">
            <AnimatedNumber value={sim?.final_corpus ?? 0} prefix="₹" decimals={0} />
          </div>
        </div>

        {/* Warm Sand Compounding Spec Sheet */}
        <BentoCard
          layoutId="savings-card"
          className="bg-[#F5D293] text-[#0A0A0A] p-5 border border-[#0A0A0A] flex-1 space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#0A0A0A]">
            <span className="font-mono text-xs font-bold uppercase flex items-center gap-2">
              <PiggyBank className="w-4 h-4" />
              FUTURE WEALTH SPECIFICATION ({years} YEARS @ {sim?.effective_annual_rate_pct ?? rate}% EFF)
            </span>
          </div>

          {/* Interactive Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FFFFFF] border border-[#0A0A0A] rounded-[14px] p-4">
            <div>
              <div className="flex justify-between text-xs font-mono mb-1">
                <span>Initial Deposit</span>
                <b>₹{Number(initial).toLocaleString("en-IN")}</b>
              </div>
              <input
                type="range"
                min={0}
                max={1000000}
                step={10000}
                value={initial}
                onChange={(e) => setInitial(Number(e.target.value))}
                className="w-full accent-[#FF3B00]"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs font-mono mb-1">
                <span>Monthly Contribution</span>
                <b>₹{Number(monthly).toLocaleString("en-IN")}</b>
              </div>
              <input
                type="range"
                min={1000}
                max={150000}
                step={1000}
                value={monthly}
                onChange={(e) => setMonthly(Number(e.target.value))}
                className="w-full accent-[#FF3B00]"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs font-mono mb-1">
                <span>Expected Return p.a.</span>
                <b>{rate}%</b>
              </div>
              <input
                type="range"
                min={4}
                max={24}
                step={0.5}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full accent-[#FF3B00]"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs font-mono mb-1">
                <span>Horizon</span>
                <b>{years} Years</b>
              </div>
              <input
                type="range"
                min={1}
                max={30}
                step={1}
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
                className="w-full accent-[#FF3B00]"
              />
            </div>
          </div>

          {/* Summary KPI Row */}
          {sim && (
            <div className="grid grid-cols-3 divide-x divide-[#0A0A0A] border border-[#0A0A0A] rounded-[14px] bg-[#FFFFFF]/70">
              <div className="p-3.5">
                <div className="text-[10px] font-mono uppercase">PRINCIPAL INVESTED</div>
                <div className="font-display text-lg tabular-nums mt-1">
                  ₹{sim.total_principal.toLocaleString("en-IN")}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[10px] font-mono uppercase">COMPOUND GAIN</div>
                <div className="font-display text-lg tabular-nums mt-1 text-[#FF3B00]">
                  ₹{sim.total_wealth_gained.toLocaleString("en-IN")}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[10px] font-mono uppercase">FINAL CORPUS</div>
                <div className="font-display text-lg tabular-nums mt-1">
                  ₹{sim.final_corpus.toLocaleString("en-IN")}
                </div>
              </div>
            </div>
          )}

          {/* Year-by-Year Milestone Table */}
          <div className="max-h-[240px] overflow-y-auto border border-[#0A0A0A] rounded-[14px] bg-[#FFFFFF]">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="sticky top-0 bg-[#0A0A0A] text-white text-[10px] uppercase">
                <tr>
                  <th className="p-2.5">YEAR</th>
                  <th className="p-2.5">INVESTED</th>
                  <th className="p-2.5">INTEREST EARNED</th>
                  <th className="p-2.5">TOTAL CORPUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0A0A0A]/15">
                {(sim?.yearly_breakdown || []).map((row) => (
                  <tr key={row.year}>
                    <td className="p-2.5 font-bold">YR {row.year}</td>
                    <td className="p-2.5 tabular-nums">₹{row.principal_invested.toLocaleString("en-IN")}</td>
                    <td className="p-2.5 tabular-nums text-[#FF3B00] font-bold">
                      +₹{row.interest_earned.toLocaleString("en-IN")}
                    </td>
                    <td className="p-2.5 tabular-nums font-bold">₹{row.total_corpus.toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </BentoCard>
      </div>

      {/* RIGHT STACK: GOALS & ROUND-UP SIMULATOR */}
      <div className="lg:col-span-3 flex flex-col gap-[12px]">
        <motion.div
          whileHover={{ y: -2 }}
          onClick={onOpenCopilot}
          className="bg-[#FF3B00] text-white rounded-[20px] p-5 cursor-pointer flex flex-col justify-between min-h-[145px]"
        >
          <div className="flex items-center justify-between">
            <span className="font-display text-lg">GOAL ACCELERATOR</span>
            <Sparkles className="w-5 h-5" />
          </div>
          <p className="text-xs text-white/90">
            Ask Copilot how to reallocate discretionary spend to hit your savings goals months early.
          </p>
          <div className="text-[11px] font-mono font-bold uppercase pt-2 border-t border-white/25">
            OPTIMIZE GOALS →
          </div>
        </motion.div>

        {/* Active Goal Buckets */}
        <div className="bg-[#FFFFFF] rounded-[20px] p-4 space-y-3">
          <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
            ACTIVE GOAL BUCKETS
          </div>
          {goals.length === 0 && (
            <div className="text-xs font-mono text-neutral-500">
              No vaults yet. Create a goal on the left (e.g. Kashmir Trip ₹50,000) and log your savings here!
            </div>
          )}
          {goals.map((g) => (
            <div key={g.id} className="p-3 rounded-[12px] border border-[#0A0A0A]/15 space-y-2">
              <div className="flex justify-between items-center text-xs font-bold">
                <span>{g.title}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[#FF3B00]">{g.progress_pct}%</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteGoal(g.id)}
                    title="Delete Goal"
                    className="text-neutral-400 hover:text-[#FF3B00]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                <div className="h-full bg-[#0A0A0A]" style={{ width: `${g.progress_pct}%` }} />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-neutral-500">
                <span>₹{g.current_amount.toLocaleString("en-IN")} / ₹{g.target_amount.toLocaleString("en-IN")}</span>
                <span>{g.months_to_goal}m left</span>
              </div>
              <div className="flex gap-1.5 pt-1">
                <input
                  type="number"
                  placeholder="+ Add saved ₹"
                  value={depositInputs[g.id] || ""}
                  onChange={(e) => setDepositInputs((prev) => ({ ...prev, [g.id]: e.target.value }))}
                  className="flex-1 px-2.5 py-1 rounded-full border border-[#0A0A0A]/25 text-[11px] font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleDepositGoal(g.id)}
                  className="px-3 py-1 rounded-full bg-[#FF3B00] text-white text-[10px] font-mono font-bold uppercase hover:bg-[#0A0A0A] transition-colors"
                >
                  LOG
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Round-Up Micro-Savings */}
        {roundups && (
          <div className="bg-[#14171F] text-white rounded-[20px] p-4 flex-1 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-[#F5D293] uppercase">ROUND-UP ETF SIMULATOR</span>
              <Zap className="w-4 h-4 text-[#FF3B00]" />
            </div>
            <div className="font-display text-2xl tabular-nums">
              ₹{roundups.projected_5y_etf.toLocaleString("en-IN")}
            </div>
            <div className="text-[11px] font-mono text-neutral-400">
              5Y Index ETF projection from ₹{roundups.monthly_roundup_savings}/mo spare change
            </div>
            <div className="pt-2 border-t border-white/10 space-y-1.5">
              {roundups.nudges.slice(0, 2).map((n, i) => (
                <div key={i} className="text-[10px] text-neutral-300 leading-snug">
                  • {n}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
