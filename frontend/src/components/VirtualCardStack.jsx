import React, { useState } from "react";
import { motion } from "framer-motion";
import { Lock, Unlock, Plus, CreditCard, Trash2 } from "lucide-react";
import { SWISS_SPRING } from "./MotionPrimitives";

const THEME_STYLES = {
  obsidian: "bg-[#14171F] text-white border-[#2E3440]",
  sand: "bg-[#F5D293] text-[#0A0A0A] border-[#0A0A0A]",
  orange: "bg-[#FF3B00] text-white border-[#0A0A0A]",
  white: "bg-[#FFFFFF] text-[#0A0A0A] border-[#0A0A0A]",
};

export default function VirtualCardStack({ cards = [], onCardAction, onDeleteCard }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-mono uppercase tracking-widest text-neutral-500">
          LIQUIDITY VAULT ({cards.length} CARDS)
        </span>
        <button
          onClick={() => setExpanded((e) => !e)}
          className="text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-full border border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors"
        >
          {expanded ? "STACK" : "FAN OUT"}
        </button>
      </div>

      <div
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        className="space-y-2"
      >
        {cards.map((card, idx) => {
          const style = THEME_STYLES[card.card_theme] || THEME_STYLES.obsidian;
          return (
            <motion.div
              key={card.id}
              layout
              transition={SWISS_SPRING}
              style={{
                marginTop: !expanded && idx > 0 ? "-38px" : "0px",
                zIndex: cards.length - idx,
              }}
              className={`relative rounded-[16px] p-4 border ${style} transition-shadow`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 opacity-80" />
                  <span className="font-mono font-bold text-xs tracking-wider">{card.network}</span>
                </div>
                <span className="font-mono text-[11px] opacity-80">•••• {card.last4}</span>
              </div>

              <div className="mt-3 flex items-end justify-between">
                <div>
                  <div className="text-[10px] font-mono uppercase opacity-75">{card.label}</div>
                  <div className="font-mono font-bold text-lg tabular-nums">
                    ₹{Number(card.balance).toLocaleString("en-IN")}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {onCardAction && (
                    <>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onCardAction(card.id, "topup", 5000);
                        }}
                        title="Top Up ₹5,000"
                        className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center border border-current/20"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onCardAction(card.id, card.is_frozen ? "unfreeze" : "freeze", 0);
                        }}
                        title={card.is_frozen ? "Unfreeze Card" : "Freeze Card"}
                        className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center border border-current/20"
                      >
                        {card.is_frozen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                      {onDeleteCard && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCard(card.id);
                          }}
                          title="Delete Card"
                          className="w-7 h-7 rounded-full bg-white/15 hover:bg-[#FF3B00] hover:text-white flex items-center justify-center border border-current/20"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
              {card.is_frozen && (
                <div className="mt-1.5 inline-block px-2 py-0.5 rounded-full bg-[#0A0A0A] text-[#FF3B00] text-[9px] font-mono font-bold uppercase">
                  FROZEN
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
