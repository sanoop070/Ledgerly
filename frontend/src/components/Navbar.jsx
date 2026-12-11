import React, { useState, useEffect } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, LogOut, ShieldCheck, Activity, Coins, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../api/client";
import { SWISS_SPRING, AnimatedNumber } from "./MotionPrimitives";

const NAV_ITEMS = [
  { to: "/hub", label: "4 TILES", badge: "HUB" },
  { to: "/stocks", label: "STOCKS & IPO", badge: "LIVE" },
  { to: "/budget", label: "BUDGETING", badge: "CAL" },
  { to: "/savings", label: "SAVINGS", badge: "SIP" },
  { to: "/zen", label: "ZEN ARCADE", badge: "PLAY" },
];

export default function Navbar({ netWorth = 0, onOpenCopilot, onAskAI }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState("");
  const [tickers, setTickers] = useState([]);

  useEffect(() => {
    apiFetch("/api/stocks/screener")
      .then((res) => {
        const items = (res.screener || []).map((s) => ({
          sym: s.ticker,
          val: `${s.currency === "INR" ? "₹" : "$"}${Number(s.price).toLocaleString("en-IN")}`,
          chg: `${s.change_pct >= 0 ? "+" : ""}${Number(s.change_pct).toFixed(2)}%`,
          up: s.change_pct >= 0,
        }));
        setTickers(items);
      })
      .catch(() => {});
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return;
    setQuickQuery("");
    if (onAskAI) onAskAI(q);
    else if (onOpenCopilot) onOpenCopilot();
  };

  return (
    <header className="w-full space-y-[12px]">
      {/* Top Micro-Ticker Bar on Pitch Black Canvas */}
      <div className="flex items-center justify-between gap-3 px-1 overflow-hidden">
        <div className="flex items-center gap-2 overflow-hidden flex-1">
          <div className="shrink-0 flex items-center gap-1.5 bg-[#14171F] text-[#F5D293] border border-[#262626] rounded-full px-3 py-1 text-[11px] font-mono tracking-wider uppercase">
            <span className="w-2 h-2 rounded-full bg-[#FF3B00] animate-pulse" />
            <span>LIVE QUANT FEED</span>
          </div>
          <div className="overflow-hidden flex-1">
            <div className="animate-ticker gap-2">
              {(tickers.length ? [...tickers, ...tickers] : [{ sym: "LOADING LIVE FEED...", val: "", chg: "", up: true }]).map((t, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 bg-[#14171F] border border-[#262626] rounded-full px-3 py-1 text-[11px] font-mono text-white whitespace-nowrap"
                >
                  <span className="text-[#F5D293] font-semibold">{t.sym}</span>
                  <span className="tabular-nums">{t.val}</span>
                  <span className={t.up ? "text-[#FF3B00] font-semibold" : "text-neutral-400"}>{t.chg}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <span className="bg-[#FFFFFF] text-[#0A0A0A] rounded-full px-3 py-1 text-[10px] font-mono font-bold tracking-widest uppercase">
            © VANTAGE OS 2026
          </span>
        </div>
      </div>

      {/* Main Stark White Swiss Header Banner */}
      <div className="bg-[#FFFFFF] text-[#0A0A0A] rounded-[20px] px-4 md:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        {/* Brand Mark -> returns to Landing Page */}
        <div
          onClick={() => navigate("/")}
          title="Back to Ledgerly Landing Page"
          className="flex items-baseline gap-1 cursor-pointer select-none"
        >
          <span className="font-display text-2xl md:text-3xl tracking-[-0.04em] font-black leading-none">
            Ledgerly
          </span>
          <span className="text-[#FF3B00] font-display text-xl md:text-2xl leading-none">®</span>
        </div>

        {/* Center Pill Navigation with Sliding Active Indicator */}
        <nav className="flex flex-wrap items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const active = location.pathname === item.to;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className="relative px-3.5 py-2 rounded-full border border-[#0A0A0A]/20 text-xs font-bold tracking-tight flex items-center gap-2 transition-colors hover:border-[#0A0A0A]"
              >
                {active && (
                  <motion.span
                    layoutId="active-nav-pill"
                    transition={SWISS_SPRING}
                    className="absolute inset-0 rounded-full bg-[#0A0A0A]"
                  />
                )}
                <span className={`relative z-10 ${active ? "text-white" : "text-[#0A0A0A]"}`}>
                  {item.label}
                </span>
                <span
                  className={`relative z-10 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    active ? "bg-[#FF3B00] text-white" : "bg-[#F5D293] text-[#0A0A0A]"
                  }`}
                >
                  {item.badge}
                </span>
              </NavLink>
            );
          })}
        </nav>

        {/* Right Net Worth Readout + Circular Action Icons + Auth Pill */}
        <div className="flex items-center gap-2.5 ml-auto">
          <div className="hidden sm:flex flex-col items-end pr-2 border-r border-[#0A0A0A]/15">
            <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
              NET WORTH
            </span>
            <AnimatedNumber
              value={netWorth}
              prefix="₹"
              decimals={0}
              className="font-mono font-bold text-sm md:text-base text-[#0A0A0A]"
            />
          </div>

          <div
            title="Zen Focus Coins"
            className="hidden lg:flex items-center gap-1 bg-[#F5D293] border border-[#0A0A0A] rounded-full px-2.5 py-1.5 text-xs font-mono font-bold"
          >
            <Coins className="w-3.5 h-3.5" />
            <span>{user?.zen_coins ?? 0}</span>
          </div>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onOpenCopilot}
            title="Open Agentic AI Copilot"
            className="w-9 h-9 rounded-full bg-[#FF3B00] text-white flex items-center justify-center border border-[#0A0A0A]"
          >
            <Sparkles className="w-4 h-4" />
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate("/stocks")}
            title="Market Terminal"
            className="w-9 h-9 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center"
          >
            <Activity className="w-4 h-4" />
          </motion.button>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 bg-[#0A0A0A] text-white hover:bg-[#FF3B00] transition-colors rounded-full px-3.5 py-2 text-[11px] font-mono font-bold uppercase tracking-wider"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{user?.is_demo ? "DEMO" : "USER"}</span>
            <LogOut className="w-3 h-3 ml-0.5" />
          </button>
        </div>
      </div>

      {/* Google-Style Natural Language AI Search Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="bg-[#FFFFFF] rounded-full px-4 py-2 flex items-center gap-3 border border-[#0A0A0A]"
      >
        <div className="w-7 h-7 rounded-full bg-[#FF3B00] text-white flex items-center justify-center shrink-0">
          <Search className="w-3.5 h-3.5" />
        </div>
        <input
          type="text"
          value={quickQuery}
          onChange={(e) => setQuickQuery(e.target.value)}
          placeholder="Ask Ledgerly AI anything in plain English (e.g. 'How much did I spend on clothes?' or 'Which stock is my best bet?')"
          className="flex-1 bg-transparent text-xs md:text-sm text-[#0A0A0A] placeholder:text-neutral-400 focus:outline-none"
        />
        <button
          type="submit"
          className="px-4 py-1.5 rounded-full bg-[#0A0A0A] text-white hover:bg-[#FF3B00] transition-colors text-[11px] font-mono font-bold uppercase tracking-wider shrink-0"
        >
          ASK AI
        </button>
      </form>
    </header>
  );
}
