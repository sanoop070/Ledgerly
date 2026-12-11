import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Search, Sparkles, TrendingUp, Award, Layers, Plus, Trash2, ExternalLink } from "lucide-react";
import { apiFetch } from "../api/client";
import { BentoCard, SWISS_SPRING } from "../components/MotionPrimitives";

const TIMEFRAMES = ["24H", "1W", "1M", "1Y", "5Y", "ALL"];

const GROWW_SLUGS = {
  "TCS.NS": "https://groww.in/stocks/tata-consultancy-services-ltd",
  "INFY.NS": "https://groww.in/stocks/infosys-ltd",
  "RELIANCE.NS": "https://groww.in/stocks/reliance-industries-ltd",
  "HDFCBANK.NS": "https://groww.in/stocks/hdfc-bank-ltd",
};

function getBuyPortalUrl(sym) {
  const upper = (sym || "").toUpperCase();
  if (GROWW_SLUGS[upper]) return { label: "GROWW", url: GROWW_SLUGS[upper] };
  if (upper.endsWith(".NS")) {
    const clean = upper.replace(".NS", "");
    return { label: "GROWW", url: `https://groww.in/search?q=${encodeURIComponent(clean)}` };
  }
  if (upper === "BTC-USD") return { label: "TRADINGVIEW", url: "https://www.tradingview.com/symbols/BTCUSD/" };
  return { label: "TRADINGVIEW", url: `https://www.tradingview.com/symbols/${encodeURIComponent(upper)}/` };
}

export default function StocksPage({ onOpenCopilot }) {
  const [ticker, setTicker] = useState("NVDA");
  const [searchInput, setSearchInput] = useState("NVDA");
  const [timeframe, setTimeframe] = useState("1Y");
  const [tab, setTab] = useState("portfolio"); // portfolio | chart | screener | ipo
  const [quote, setQuote] = useState(null);
  const [screener, setScreener] = useState([]);
  const [portfolio, setPortfolio] = useState(null);
  const [ipos, setIpos] = useState([]);
  const [buyTicker, setBuyTicker] = useState("");
  const [buyQty, setBuyQty] = useState("");
  const [buyPrice, setBuyPrice] = useState("");

  const loadQuote = async (tk, tf) => {
    try {
      const q = await apiFetch(`/api/stocks/quote?ticker=${encodeURIComponent(tk)}&timeframe=${tf}`);
      setQuote(q);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadQuote(ticker, timeframe);
  }, [ticker, timeframe]);

  const loadPortfolio = () => {
    apiFetch("/api/stocks/portfolio").then((r) => setPortfolio(r)).catch(() => {});
  };

  useEffect(() => {
    apiFetch("/api/stocks/screener").then((r) => setScreener(r.screener || [])).catch(() => {});
    loadPortfolio();
    apiFetch("/api/stocks/ipos").then((r) => setIpos(r.ipos || [])).catch(() => {});
  }, []);

  const handleAddHolding = async (e) => {
    e.preventDefault();
    if (!buyTicker || !buyQty || !buyPrice) return;
    const tk = buyTicker.trim().toUpperCase();
    await apiFetch("/api/stocks/portfolio", {
      method: "POST",
      body: JSON.stringify({
        ticker: tk,
        quantity: Number(buyQty),
        avg_buy_price: Number(buyPrice),
        currency: tk.endsWith(".NS") ? "INR" : "USD",
      }),
    });
    setBuyTicker("");
    setBuyQty("");
    setBuyPrice("");
    loadPortfolio();
  };

  const handleDeleteHolding = async (id) => {
    await apiFetch(`/api/stocks/portfolio/${id}`, { method: "DELETE" });
    loadPortfolio();
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchInput.trim()) setTicker(searchInput.trim().toUpperCase());
  };

  // Build SVG path for price + SMA20
  const series = quote?.series || [];
  const closes = series.map((p) => p.close);
  const minP = closes.length ? Math.min(...closes) * 0.99 : 0;
  const maxP = closes.length ? Math.max(...closes) * 1.01 : 1;
  const spanP = maxP - minP || 1;

  const toCoords = (vals) =>
    vals
      .map((v, i) => {
        if (v == null) return null;
        const x = (i / Math.max(vals.length - 1, 1)) * 600;
        const y = 180 - ((v - minP) / spanP) * 160;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .filter(Boolean)
      .join(" ");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-[12px]">
      {/* LEFT NARROW SIDEBAR — MY STOCKS ON TOP, QUANT TERMINAL BELOW */}
      <div className="lg:col-span-2 bg-[#FFFFFF] rounded-[20px] p-5 flex flex-col justify-between">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
            LEDGERLY — STOCKS &amp; IPO
          </div>

          {/* MY STOCKS FIRST AT THE TOP */}
          <div className="mt-3 space-y-1.5">
            <div className="text-[10px] font-mono uppercase text-[#FF3B00] font-bold">MY PORTFOLIO STOCKS</div>
            {(portfolio?.holdings || []).length === 0 ? (
              <div className="text-[11px] font-mono text-neutral-500 pb-2">No stocks added yet</div>
            ) : (
              (portfolio?.holdings || []).map((h) => (
                <button
                  key={h.id}
                  onClick={() => {
                    setSearchInput(h.ticker);
                    setTicker(h.ticker);
                    setTab("chart");
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-full text-xs font-mono font-bold flex items-center justify-between transition-colors ${
                    ticker === h.ticker ? "bg-[#0A0A0A] text-[#F5D293]" : "bg-[#F5D293]/50 hover:bg-[#F5D293]"
                  }`}
                >
                  <span>{h.ticker}</span>
                  <span className={h.unrealized_pnl_pct >= 0 ? "text-emerald-700" : "text-[#FF3B00]"}>
                    {h.unrealized_pnl_pct >= 0 ? "+" : ""}{h.unrealized_pnl_pct}%
                  </span>
                </button>
              ))
            )}
          </div>

          {/* QUANT EQUITY TERMINAL BELOW */}
          <div className="mt-5 pt-4 border-t border-[#0A0A0A]/15">
            <h1 className="font-display text-lg tracking-[-0.03em] leading-tight">
              QUANT EQUITY TERMINAL
            </h1>
            <p className="mt-1.5 text-[11px] text-neutral-600 leading-relaxed">
              Search any stock for live charts, AI Alpha scores, and IPOs.
            </p>

            <form onSubmit={handleSearch} className="mt-3 space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-neutral-500" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Ticker (e.g. NVDA, TCS.NS)"
                  className="w-full pl-8 pr-3 py-2 rounded-full border border-[#0A0A0A]/25 text-xs font-mono uppercase focus:outline-none focus:border-[#0A0A0A]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-full bg-[#0A0A0A] text-white text-[11px] font-mono font-bold uppercase hover:bg-[#FF3B00] transition-colors"
              >
                LOAD TICKER
              </button>
            </form>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-[#0A0A0A]/15 space-y-1.5">
          <div className="text-[10px] font-mono uppercase text-neutral-500 mb-1">MARKET RESEARCH (PUBLIC)</div>
          {["NVDA", "AAPL", "RELIANCE.NS", "TCS.NS", "INFY.NS", "BTC-USD"].map((sym) => (
            <button
              key={sym}
              onClick={() => {
                setSearchInput(sym);
                setTicker(sym);
                setTab("chart");
              }}
              className={`w-full text-left px-3 py-1.5 rounded-full text-xs font-mono font-bold transition-colors ${
                ticker === sym ? "bg-[#FF3B00] text-white" : "hover:bg-[#F5D293]"
              }`}
            >
              {sym}
            </button>
          ))}
        </div>
      </div>

      {/* CENTER HERO */}
      <div className="lg:col-span-7 flex flex-col gap-[12px]">
        {/* Top Pill Bar */}
        <div className="bg-[#FFFFFF] rounded-[20px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {TIMEFRAMES.map((tf) => {
              const active = timeframe === tf;
              return (
                <button
                  key={tf}
                  onClick={() => setTimeframe(tf)}
                  className="relative w-9 h-9 rounded-full text-[11px] font-mono font-bold flex items-center justify-center border border-[#0A0A0A]/25"
                >
                  {active && (
                    <motion.span
                      layoutId="stocks-tf-pill"
                      transition={SWISS_SPRING}
                      className="absolute inset-0 rounded-full border-2 border-[#FF3B00]"
                    />
                  )}
                  <span className="relative z-10">{tf}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "portfolio", label: "MY PORTFOLIO" },
              { id: "chart", label: "MARKET CHART" },
              { id: "screener", label: "AI SCREENER" },
              { id: "ipo", label: "IPO BOARD" },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-full text-[10px] font-mono font-bold uppercase border transition-colors ${
                  tab === t.id
                    ? "bg-[#0A0A0A] text-white border-[#0A0A0A]"
                    : "bg-white text-[#0A0A0A] border-[#0A0A0A]/25 hover:border-[#0A0A0A]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Warm Sand Specification Sheet */}
        <BentoCard
          layoutId="stocks-card"
          className="bg-[#F5D293] text-[#0A0A0A] p-5 border border-[#0A0A0A] flex-1"
        >
          {tab === "chart" && quote && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between pb-3 border-b border-[#0A0A0A] gap-2">
                <div>
                  <span className="font-mono text-xs font-bold uppercase tracking-widest">
                    EQUITY SPECIFICATION SHEET • {quote.ticker}
                  </span>
                  <div className="flex items-baseline gap-3 mt-1">
                    <span className="font-display text-3xl tabular-nums">
                      {quote.ticker.endsWith(".NS") ? "₹" : "$"}
                      {quote.price.toLocaleString("en-IN")}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                        quote.change_pct >= 0 ? "bg-[#0A0A0A] text-[#F5D293]" : "bg-[#FF3B00] text-white"
                      }`}
                    >
                      {quote.change_pct >= 0 ? "+" : ""}
                      {quote.change_pct}%
                    </span>
                  </div>
                </div>
                <div className="text-right flex flex-col items-end gap-1.5">
                  <div className="text-[10px] font-mono uppercase">ML ALPHA RATING</div>
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#FF3B00] text-white font-mono font-bold text-xs border border-[#0A0A0A]">
                    <span>{quote.alpha.alpha_score}/100</span>
                    <span>•</span>
                    <span>{quote.alpha.rating}</span>
                  </div>
                  <a
                    href={getBuyPortalUrl(quote.ticker).url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0A0A0A] text-[#F5D293] text-[10px] font-mono font-bold uppercase hover:bg-[#FF3B00] hover:text-white transition-colors"
                  >
                    <span>BUY ON {getBuyPortalUrl(quote.ticker).label}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Technical SVG Chart */}
              <div className="bg-[#FFFFFF] border border-[#0A0A0A] rounded-[14px] p-4">
                <div className="flex justify-between text-[10px] font-mono text-neutral-500 mb-2">
                  <span>CLOSE PRICE (BLACK) • SMA-20 (ELECTRIC ORANGE)</span>
                  <span>RSI(14): {quote.rsi_14} | SHARPE: {quote.sharpe_20}</span>
                </div>
                <svg viewBox="0 0 600 190" className="w-full h-48 overflow-visible">
                  <polyline
                    fill="none"
                    stroke="#0A0A0A"
                    strokeWidth="2.2"
                    points={toCoords(closes)}
                  />
                  <polyline
                    fill="none"
                    stroke="#FF3B00"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                    points={toCoords(series.map((p) => p.sma20))}
                  />
                </svg>
              </div>

              {/* Subdivided Fundamental & Feature Importance Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#0A0A0A] border border-[#0A0A0A] rounded-[14px] bg-[#FFFFFF]/60">
                <div className="p-4 space-y-2">
                  <div className="text-[10px] font-mono font-bold uppercase">TECHNICALS &amp; RATIOS</div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div>RSI (14): <b>{quote.rsi_14}</b></div>
                    <div>MACD Hist: <b>{quote.macd_hist}</b></div>
                    <div>SMA 20: <b>{quote.sma_20}</b></div>
                    <div>SMA 50: <b>{quote.sma_50}</b></div>
                    <div>P/E Ratio: <b>{quote.pe_ratio}x</b></div>
                    <div>NLP Sent: <b>{quote.sentiment >= 0 ? "+" : ""}{quote.sentiment}</b></div>
                  </div>
                </div>
                <div className="p-4 space-y-2">
                  <div className="text-[10px] font-mono font-bold uppercase">EXPLAINABLE ML FEATURE WEIGHTS</div>
                  {quote.alpha.feature_breakdown.map((f) => (
                    <div key={f.factor} className="space-y-0.5">
                      <div className="flex justify-between text-[10px] font-mono">
                        <span>{f.factor}</span>
                        <span className="font-bold">{f.value} ({f.weight}%)</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#0A0A0A]/15 rounded-full overflow-hidden">
                        <div className="h-full bg-[#FF3B00]" style={{ width: `${Math.min(100, f.weight * 2.2)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "screener" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[#0A0A0A]">
                <span className="font-mono text-xs font-bold uppercase">
                  ML &ldquo;BEST STOCK TO BUY RIGHT NOW&rdquo; ALPHA SCREENER
                </span>
                <TrendingUp className="w-4 h-4" />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="border-b border-[#0A0A0A] text-[10px] uppercase">
                      <th className="py-2 pr-2">TICKER</th>
                      <th className="py-2 pr-2">PRICE</th>
                      <th className="py-2 pr-2">RSI(14)</th>
                      <th className="py-2 pr-2">SHARPE</th>
                      <th className="py-2 pr-2">ALPHA</th>
                      <th className="py-2 pr-2">RATING</th>
                      <th className="py-2 text-right">TRADE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0A0A0A]/25">
                    {screener.map((row) => {
                      const portal = getBuyPortalUrl(row.ticker);
                      return (
                      <tr
                        key={row.ticker}
                        onClick={() => {
                          setTicker(row.ticker);
                          setSearchInput(row.ticker);
                          setTab("chart");
                        }}
                        className="cursor-pointer hover:bg-white/60 transition-colors"
                      >
                        <td className="py-2.5 pr-2 font-bold">{row.ticker}</td>
                        <td className="py-2.5 pr-2 tabular-nums">
                          {row.currency === "INR" ? "₹" : "$"}
                          {row.price}
                        </td>
                        <td className="py-2.5 pr-2 tabular-nums">{row.rsi_14}</td>
                        <td className="py-2.5 pr-2 tabular-nums">{row.sharpe_20}</td>
                        <td className="py-2.5 pr-2 font-bold tabular-nums">{row.alpha_score}</td>
                        <td className="py-2.5 pr-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              row.rating === "STRONG BUY"
                                ? "bg-[#FF3B00] text-white"
                                : "bg-[#0A0A0A] text-[#F5D293]"
                            }`}
                          >
                            {row.rating}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <a
                            href={portal.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0A0A0A] text-white hover:bg-[#FF3B00] text-[10px] font-bold uppercase"
                          >
                            <span>{portal.label}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "portfolio" && portfolio && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#0A0A0A]">
                <span className="font-mono text-xs font-bold uppercase">
                  MY PORTFOLIO (YOUR OWN INVESTMENTS)
                </span>
                <Award className="w-4 h-4" />
              </div>

              {portfolio.holdings.length > 0 && (() => {
                const totalInvested = portfolio.holdings.reduce((acc, h) => acc + h.quantity * h.avg_buy_price, 0);
                const totalCurrent = portfolio.holdings.reduce((acc, h) => acc + h.market_value, 0);
                const totalPnl = totalCurrent - totalInvested;
                const totalPnlPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;
                return (
                  <div className="grid grid-cols-3 divide-x divide-[#0A0A0A] border border-[#0A0A0A] rounded-[14px] bg-[#FFFFFF]">
                    <div className="p-3">
                      <div className="text-[10px] font-mono uppercase text-neutral-500">INVESTED</div>
                      <div className="font-display text-lg tabular-nums mt-0.5">
                        {totalInvested.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-[10px] font-mono uppercase text-neutral-500">CURRENT VALUE</div>
                      <div className="font-display text-lg tabular-nums mt-0.5">
                        {totalCurrent.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-[10px] font-mono uppercase text-neutral-500">PROFIT / LOSS</div>
                      <div className={`font-display text-lg tabular-nums mt-0.5 ${totalPnl >= 0 ? "text-emerald-600" : "text-[#FF3B00]"}`}>
                        {totalPnl >= 0 ? "+" : ""}{totalPnl.toLocaleString("en-IN", { maximumFractionDigits: 0 })} ({totalPnlPct >= 0 ? "+" : ""}{totalPnlPct.toFixed(1)}%)
                      </div>
                    </div>
                  </div>
                );
              })()}

              <form onSubmit={handleAddHolding} className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-[#FFFFFF] border border-[#0A0A0A] rounded-[14px] p-3">
                <input
                  type="text"
                  required
                  placeholder="Ticker (e.g. TCS.NS)"
                  value={buyTicker}
                  onChange={(e) => setBuyTicker(e.target.value)}
                  className="px-3 py-1.5 rounded-full border border-[#0A0A0A]/25 text-xs font-mono uppercase"
                />
                <input
                  type="number"
                  required
                  step="any"
                  placeholder="Qty"
                  value={buyQty}
                  onChange={(e) => setBuyQty(e.target.value)}
                  className="px-3 py-1.5 rounded-full border border-[#0A0A0A]/25 text-xs font-mono"
                />
                <input
                  type="number"
                  required
                  step="any"
                  placeholder="Buy Price"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  className="px-3 py-1.5 rounded-full border border-[#0A0A0A]/25 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="py-1.5 rounded-full bg-[#FF3B00] text-white border border-[#0A0A0A] text-xs font-mono font-bold uppercase flex items-center justify-center gap-1 hover:bg-[#0A0A0A]"
                >
                  <Plus className="w-3.5 h-3.5" /> ADD STOCK
                </button>
              </form>

              {portfolio.holdings.length === 0 && (
                <div className="p-4 rounded-[14px] bg-[#FFFFFF] border border-[#0A0A0A] text-xs font-mono text-neutral-600">
                  Your portfolio is empty. Add any stocks you own above to track their live price and AI score!
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {portfolio.best_track_record && (
                  <div className="bg-[#FFFFFF] border border-[#0A0A0A] rounded-[14px] p-3.5">
                    <div className="text-[10px] font-mono uppercase text-neutral-500">#1 HISTORICAL TRACK RECORD</div>
                    <div className="font-display text-xl mt-1">{portfolio.best_track_record.ticker}</div>
                    <div className="text-xs font-mono text-[#FF3B00] font-bold">
                      {portfolio.best_track_record.historical_cagr}% CAGR • {portfolio.best_track_record.win_rate}% Win Rate
                    </div>
                  </div>
                )}
                {portfolio.highest_yield && (
                  <div className="bg-[#0A0A0A] text-white border border-[#0A0A0A] rounded-[14px] p-3.5">
                    <div className="text-[10px] font-mono uppercase text-[#F5D293]">#1 HIGHEST FORWARD YIELD</div>
                    <div className="font-display text-xl mt-1">{portfolio.highest_yield.ticker}</div>
                    <div className="text-xs font-mono text-[#FF3B00] font-bold">
                      {portfolio.highest_yield.projected_12m_yield}% Projected 12M Yield
                    </div>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="border-b border-[#0A0A0A] text-[10px] uppercase">
                      <th className="py-2">STOCK</th>
                      <th className="py-2">QTY</th>
                      <th className="py-2">INVESTED</th>
                      <th className="py-2">LIVE VALUE</th>
                      <th className="py-2">P&amp;L</th>
                      <th className="py-2">AI</th>
                      <th className="py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0A0A0A]/25">
                    {portfolio.holdings.map((h) => {
                      const sym = h.currency === "INR" ? "₹" : "$";
                      const invested = h.quantity * h.avg_buy_price;
                      const pnl = h.market_value - invested;
                      return (
                        <tr key={h.id}>
                          <td className="py-2 font-bold">{h.ticker}</td>
                          <td className="py-2 tabular-nums">{h.quantity}</td>
                          <td className="py-2 tabular-nums">{sym}{invested.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</td>
                          <td className="py-2 tabular-nums font-bold">{sym}{h.market_value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</td>
                          <td className={`py-2 tabular-nums font-bold ${pnl >= 0 ? "text-emerald-700" : "text-[#FF3B00]"}`}>
                            {pnl >= 0 ? "+" : ""}{h.unrealized_pnl_pct}%
                          </td>
                          <td className="py-2 font-bold text-[#FF3B00]">{h.alpha_score}</td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteHolding(h.id)}
                              className="text-neutral-500 hover:text-[#FF3B00]"
                              title="Remove Stock"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "ipo" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[#0A0A0A]">
                <span className="font-mono text-xs font-bold uppercase">
                  IPO INTELLIGENCE &amp; LISTING TRACKER
                </span>
                <Layers className="w-4 h-4" />
              </div>
              <div className="grid grid-cols-1 gap-3">
                {ipos.map((ipo) => (
                  <div
                    key={ipo.symbol}
                    className="bg-[#FFFFFF] border border-[#0A0A0A] rounded-[14px] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm">{ipo.company}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#0A0A0A] text-[#F5D293] text-[9px] font-mono font-bold">
                          {ipo.status}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-neutral-600 mt-1">
                        Band: {ipo.price_band} | Lot: {ipo.lot_size} | GMP: <b className="text-[#FF3B00]">{ipo.gmp_pct}</b> | QIB: {ipo.subscription_qib}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-mono uppercase">ML LISTING PROB</div>
                      <div className="font-display text-xl text-[#FF3B00]">{ipo.ml_listing_prob}%</div>
                      <div className="text-[10px] font-mono font-bold">{ipo.verdict}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </BentoCard>
      </div>

      {/* RIGHT STACK */}
      <div className="lg:col-span-3 flex flex-col gap-[12px]">
        <motion.div
          whileHover={{ y: -2 }}
          onClick={onOpenCopilot}
          className="bg-[#FF3B00] text-white rounded-[20px] p-5 cursor-pointer flex flex-col justify-between min-h-[175px]"
        >
          <div className="flex items-center justify-between">
            <span className="font-display text-lg">AI EQUITY ANALYST</span>
            <Sparkles className="w-5 h-5" />
          </div>
          <p className="text-xs text-white/90">
            Ask Copilot to compare {ticker} fundamentals, RSI momentum, or rank your portfolio&apos;s forward yield.
          </p>
          <div className="text-[11px] font-mono font-bold uppercase pt-2 border-t border-white/25">
            ASK ABOUT {ticker} →
          </div>
        </motion.div>

        <div className="bg-[#FFFFFF] rounded-[20px] p-5 flex-1 space-y-3">
          <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
            TOP ML BUY CANDIDATES
          </div>
          {screener.slice(0, 4).map((s) => {
            const portal = getBuyPortalUrl(s.ticker);
            return (
              <a
                key={s.ticker}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3 rounded-[14px] border border-[#0A0A0A]/15 hover:border-[#FF3B00] flex items-center justify-between gap-2 transition-colors"
              >
                <div className="flex-1">
                  <div className="font-mono font-bold text-xs flex items-center gap-1">
                    <span>{s.ticker}</span>
                    <ExternalLink className="w-3 h-3 text-[#FF3B00]" />
                  </div>
                  <div className="text-[10px] text-neutral-500">
                    {s.rating} • Buy on {portal.label}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#F5D293] border border-[#0A0A0A] flex items-center justify-center font-mono font-bold text-[11px] shrink-0">
                  {s.alpha_score}
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
