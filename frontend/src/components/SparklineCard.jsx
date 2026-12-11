import React from "react";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";

export default function SparklineCard({
  ticker,
  subtitle,
  price,
  changePct,
  series = [],
  dark = false,
  onClick,
}) {
  const isUp = Number(changePct) >= 0;
  const min = series.length ? Math.min(...series) : 0;
  const max = series.length ? Math.max(...series) : 1;
  const span = max - min || 1;

  const points = series
    .map((val, idx) => {
      const x = (idx / Math.max(series.length - 1, 1)) * 100;
      const y = 32 - ((val - min) / span) * 26;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div
      onClick={onClick}
      className={`rounded-[16px] p-3.5 border transition-transform hover:-translate-y-0.5 ${
        onClick ? "cursor-pointer" : ""
      } ${
        dark
          ? "bg-[#14171F] text-white border-[#2A2E39]"
          : "bg-[#FFFFFF] text-[#0A0A0A] border-[#0A0A0A]/15"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-mono font-bold text-xs tracking-tight">{ticker}</div>
          {subtitle && (
            <div className={`text-[10px] truncate max-w-[110px] ${dark ? "text-neutral-400" : "text-neutral-500"}`}>
              {subtitle}
            </div>
          )}
        </div>
        <span
          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold tabular-nums ${
            isUp ? "bg-[#F5D293] text-[#0A0A0A]" : "bg-[#FF3B00] text-white"
          }`}
        >
          {isUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          {isUp ? "+" : ""}
          {Number(changePct).toFixed(2)}%
        </span>
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-2">
        <div className="font-mono font-bold text-sm tabular-nums">{price}</div>
        {series.length > 1 && (
          <svg viewBox="0 0 100 36" className="w-20 h-8 overflow-visible">
            <polyline
              fill="none"
              stroke={isUp ? (dark ? "#F5D293" : "#0A0A0A") : "#FF3B00"}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={points}
            />
          </svg>
        )}
      </div>
    </div>
  );
}
