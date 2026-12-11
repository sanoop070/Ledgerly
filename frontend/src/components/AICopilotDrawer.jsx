import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, Sparkles, Cpu, ArrowUpRight } from "lucide-react";
import { streamAdvisorChat } from "../api/client";
import { SWISS_SPRING } from "./MotionPrimitives";

const SUGGESTED_PROMPTS = [
  "I spent too much on clothes this month, how much should I cut back to invest ₹15,000 into my highest-yielding stock?",
  "Analyze NVDA & RELIANCE.NS alpha scores and current RSI momentum.",
  "Check my spending anomalies and Safe-to-Spend daily limit.",
];

export default function AICopilotDrawer({ open, onClose, activePage = "hub", initialQuery = "", onClearInitialQuery }) {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "VANTAGE AI COPILOT online. Ask me anything in plain English — I have live tool-calling access to your ledger, anomalies, portfolio, and market feeds.",
      tools: [],
    },
  ]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    if (open && initialQuery) {
      sendMessage(initialQuery);
      if (onClearInitialQuery) onClearInitialQuery();
    }
  }, [open, initialQuery]);

  const sendMessage = async (textOverride) => {
    const query = (textOverride ?? input).trim();
    if (!query || streaming) return;

    setInput("");
    setMessages((prev) => [
      ...prev,
      { role: "user", content: query },
      { role: "assistant", content: "", tools: [] },
    ]);
    setStreaming(true);

    try {
      await streamAdvisorChat({
        message: query,
        history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        activePage,
        onEvent: (type, data) => {
          setMessages((prev) => {
            const copy = [...prev];
            const last = { ...copy[copy.length - 1] };
            if (type === "tool_call") {
              last.tools = [...(last.tools || []), { name: data.tool, status: "running" }];
            } else if (type === "tool_result") {
              last.tools = (last.tools || []).map((t) =>
                t.name === data.tool ? { ...t, status: "done", summary: data.summary } : t
              );
            } else if (type === "token") {
              last.content = (last.content || "") + data.text;
            }
            copy[copy.length - 1] = last;
            return copy;
          });
        },
      });
    } catch (err) {
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = {
          role: "assistant",
          content: `Connection error: ${err.message}`,
          tools: [],
        };
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black z-40"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={SWISS_SPRING}
            className="fixed top-3 right-3 bottom-3 w-[calc(100vw-24px)] sm:w-[460px] bg-[#FFFFFF] text-[#0A0A0A] rounded-[20px] border-2 border-[#0A0A0A] z-50 flex flex-col overflow-hidden"
          >
            {/* Electric Orange Header */}
            <div className="bg-[#FF3B00] text-white px-5 py-4 flex items-center justify-between border-b border-[#0A0A0A]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-display text-sm tracking-tight uppercase">
                    AI FINANCIAL COPILOT
                  </div>
                  <div className="text-[10px] font-mono uppercase tracking-widest opacity-90">
                    LIVE FUNCTION-CALLING AGENT • {activePage.toUpperCase()}
                  </div>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center hover:bg-white hover:text-[#0A0A0A] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F9F9F9]">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                >
                  {m.tools && m.tools.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-1.5">
                      {m.tools.map((t, ti) => (
                        <span
                          key={ti}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5D293] border border-[#0A0A0A] text-[10px] font-mono font-bold text-[#0A0A0A]"
                        >
                          <Cpu className="w-3 h-3 text-[#FF3B00]" />
                          {t.name}
                          {t.summary ? ` • ${t.summary}` : ""}
                        </span>
                      ))}
                    </div>
                  )}
                  <div
                    className={`max-w-[90%] rounded-[16px] px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap border ${
                      m.role === "user"
                        ? "bg-[#0A0A0A] text-white border-[#0A0A0A] font-medium"
                        : "bg-[#FFFFFF] text-[#0A0A0A] border-[#0A0A0A]/20"
                    }`}
                  >
                    {m.content || (streaming && idx === messages.length - 1 ? "Executing Python tools..." : "")}
                  </div>
                </div>
              ))}
              <div ref={endRef} />
            </div>

            {/* Quick Prompts */}
            <div className="px-4 py-2 bg-[#FFFFFF] border-t border-[#0A0A0A]/15 flex gap-1.5 overflow-x-auto">
              {SUGGESTED_PROMPTS.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => sendMessage(p)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5D293] border border-[#0A0A0A] text-[10px] font-mono font-semibold hover:bg-[#FF3B00] hover:text-white transition-colors"
                >
                  <ArrowUpRight className="w-3 h-3" />
                  {p.slice(0, 34)}...
                </button>
              ))}
            </div>

            {/* Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="p-3 bg-[#FFFFFF] border-t border-[#0A0A0A] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about portfolio yield, anomalies, or SIPs..."
                className="flex-1 bg-[#F4F4F4] border border-[#0A0A0A]/20 rounded-full px-4 py-2.5 text-xs focus:outline-none focus:border-[#0A0A0A]"
              />
              <button
                type="submit"
                disabled={streaming}
                className="w-10 h-10 rounded-full bg-[#FF3B00] text-white border border-[#0A0A0A] flex items-center justify-center hover:bg-[#0A0A0A] transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
