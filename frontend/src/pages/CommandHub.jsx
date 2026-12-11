import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  BarChart3,
  Calendar,
  PiggyBank,
  Gamepad2,
  Sparkles,
  Plus,
} from "lucide-react";
import { apiFetch } from "../api/client";
import { BentoCard } from "../components/MotionPrimitives";

export default function CommandHub({ onOpenCopilot, onNetWorthUpdate }) {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);

  const loadData = async () => {
    try {
      const sumRes = await apiFetch("/api/dashboard/summary");
      setSummary(sumRes);
      if (onNetWorthUpdate) onNetWorthUpdate(sumRes.net_worth);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const FOUR_TILES = [
    {
      id: "stocks-card",
      to: "/stocks",
      icon: BarChart3,
      tag: "TILE 01",
      title: "STOCKS & IPO",
      desc: "Search global or Indian stocks, view AI buy ratings, log your own stock portfolio, and check upcoming IPOs.",
      bg: "bg-[#F5D293] text-[#0A0A0A]",
      stat: "LIVE ALPHA",
    },
    {
      id: "budget-card",
      to: "/budget",
      icon: Calendar,
      tag: "TILE 02",
      title: "BUDGETING & CALENDAR",
      desc: "Log your daily expenses on an interactive calendar, edit or delete any entry, and track category spending.",
      bg: "bg-[#FFFFFF] text-[#0A0A0A]",
      stat: `₹${Math.round(summary?.monthly_expense ?? 0).toLocaleString("en-IN")} SPENT`,
    },
    {
      id: "savings-card",
      to: "/savings",
      icon: PiggyBank,
      tag: "TILE 03",
      title: "SAVINGS ARCHITECT",
      desc: "Create goal vaults, log money you save toward each goal, and simulate compound growth.",
      bg: "bg-[#FFFFFF] text-[#0A0A0A]",
      stat: `${summary?.goals?.length ?? 0} GOALS`,
    },
    {
      id: "zen-card",
      to: "/zen",
      icon: Gamepad2,
      tag: "TILE 04",
      title: "ZEN ARCADE",
      desc: "Block Smash, Color Memory, and 4-7-8 Calm Breathing for stress relief.",
      bg: "bg-[#14171F] text-white",
      stat: "PLAY",
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-[12px]">
      {/* CENTER-LEFT 4-TILE SELECTOR */}
      <div className="lg:col-span-9 flex flex-col gap-[12px]">
        <div className="bg-[#FFFFFF] rounded-[20px] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
              SELECT A WORKSPACE MODULE
            </div>
            <h1 className="font-display text-2xl tracking-tight">CHOOSE WHERE TO GO</h1>
          </div>
          <button
            onClick={() => navigate("/budget")}
            className="px-4 py-2 rounded-full bg-[#0A0A0A] text-white border border-[#0A0A0A] text-xs font-mono font-bold uppercase flex items-center gap-2 hover:bg-[#FF3B00] transition-colors"
          >
            <Plus className="w-4 h-4" /> LOG EXPENSE
          </button>
        </div>

        {/* 2x2 Grid of the 4 Main Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px] flex-1">
          {FOUR_TILES.map((tile) => {
            const Icon = tile.icon;
            return (
              <BentoCard
                key={tile.id}
                layoutId={tile.id}
                hoverable
                onClick={() => navigate(tile.to)}
                className={`${tile.bg} border border-[#0A0A0A] p-6 flex flex-col justify-between min-h-[215px]`}
              >
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-[#0A0A0A] text-[#F5D293] text-[10px] font-mono font-bold">
                    {tile.tag}
                  </span>
                  <Icon className="w-6 h-6 text-[#FF3B00]" />
                </div>

                <div className="my-4">
                  <h2 className="font-display text-2xl tracking-tight">{tile.title}</h2>
                  <p className="mt-2 text-xs opacity-80 leading-relaxed">{tile.desc}</p>
                </div>

                <div className="pt-3 border-t border-current/15 flex items-center justify-between text-xs font-mono font-bold">
                  <span>{tile.stat}</span>
                  <span className="flex items-center gap-1">
                    OPEN <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
              </BentoCard>
            );
          })}
        </div>
      </div>

      {/* RIGHT COLUMN: AI COPILOT & SNAPSHOT */}
      <div className="lg:col-span-3 flex flex-col gap-[12px]">
        <div
          onClick={onOpenCopilot}
          className="bg-[#FF3B00] text-white rounded-[20px] p-6 cursor-pointer flex flex-col justify-between min-h-[210px] hover:-translate-y-0.5 transition-transform"
        >
          <div className="flex items-center justify-between">
            <span className="font-display text-xl leading-none">LEDGERLY AI</span>
            <div className="w-9 h-9 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xs text-white/90 leading-relaxed my-4">
            Ask me anything in plain English—log an expense, check your spending, or get simple advice on your savings &amp; stocks.
          </p>
          <div className="flex items-center justify-between pt-3 border-t border-white/25 text-xs font-mono font-bold uppercase">
            <span>OPEN AI CHAT</span>
            <ArrowUpRight className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-[#FFFFFF] rounded-[20px] p-5 flex-1 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
              YOUR SNAPSHOT
            </div>
            <div className="p-3 rounded-[14px] bg-[#F5D293] border border-[#0A0A0A]">
              <div className="text-[10px] font-mono uppercase">THIS MONTH&apos;S SPEND</div>
              <div className="font-display text-2xl tabular-nums mt-0.5">
                ₹{Math.round(summary?.monthly_expense ?? 0).toLocaleString("en-IN")}
              </div>
            </div>
            <div className="p-3 rounded-[14px] border border-[#0A0A0A]/20">
              <div className="text-[10px] font-mono uppercase text-neutral-500">SAVED IN VAULTS</div>
              <div className="font-display text-2xl tabular-nums mt-0.5">
                ₹{Math.round(summary?.goals_saved ?? 0).toLocaleString("en-IN")}
              </div>
            </div>
          </div>
          <div className="text-[10px] font-mono text-neutral-500 pt-2 border-t border-[#0A0A0A]/10">
            100% PRIVATE • NO BANK LOGINS STORED
          </div>
        </div>
      </div>
    </div>
  );
}
