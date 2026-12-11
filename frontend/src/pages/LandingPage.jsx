import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, Play } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { SWISS_SPRING } from "../components/MotionPrimitives";

const LETTERS = ["L", "e", "d", "g", "e", "r", "l", "y"];

export default function LandingPage() {
  const { user, demoLogin, logout } = useAuth();
  const navigate = useNavigate();
  const [busyDemo, setBusyDemo] = useState(false);

  const handleDiveIn = () => {
    if (user && !user.is_demo) {
      navigate("/hub");
    } else {
      if (user?.is_demo) logout();
      navigate("/login");
    }
  };

  const handleDemo = async () => {
    setBusyDemo(true);
    try {
      await demoLogin();
      navigate("/hub");
    } finally {
      setBusyDemo(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] p-4 md:p-6 flex flex-col justify-between">
      {/* Minimal Top Bar */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SWISS_SPRING}
        className="flex items-center justify-between px-2"
      >
        <span className="text-[11px] font-mono text-[#F5D293] tracking-widest uppercase">
          PERSONAL FINANCE • STOCKS • SAVINGS
        </span>
        <span className="text-[11px] font-mono text-neutral-400 uppercase">
          PRIVATE &amp; LOCAL-FIRST
        </span>
      </motion.div>

      {/* Center Animated Hero */}
      <div className="flex-1 flex items-center justify-center py-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={SWISS_SPRING}
          className="w-full max-w-4xl bg-[#F5D293] border-2 border-[#0A0A0A] rounded-[28px] p-8 md:p-16 flex flex-col items-center text-center relative overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...SWISS_SPRING, delay: 0.15 }}
            className="px-4 py-1.5 rounded-full bg-[#0A0A0A] text-[#F5D293] text-[11px] font-mono font-bold uppercase tracking-widest mb-8"
          >
            SMART MONEY, PLAIN ENGLISH
          </motion.div>

          {/* Animated Letter-by-Letter Ledgerly Wordmark */}
          <div className="flex items-baseline justify-center flex-wrap">
            {LETTERS.map((char, idx) => (
              <motion.span
                key={idx}
                initial={{ opacity: 0, y: 40, rotateX: -60 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{
                  type: "spring",
                  stiffness: 320,
                  damping: 22,
                  delay: 0.08 + idx * 0.055,
                }}
                className="font-display text-6xl sm:text-8xl md:text-9xl tracking-[-0.05em] text-[#0A0A0A] leading-none inline-block"
              >
                {char}
              </motion.span>
            ))}
            <motion.span
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 18, delay: 0.55 }}
              className="font-display text-4xl sm:text-6xl text-[#FF3B00] ml-1 inline-block"
            >
              ®
            </motion.span>
          </div>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SWISS_SPRING, delay: 0.6 }}
            className="mt-6 max-w-xl text-sm md:text-base text-[#0A0A0A]/80 font-medium leading-relaxed"
          >
            Track your own card expenses on your calendar, explore live stocks &amp; IPOs, plan savings, and ask AI anything—without financial jargon.
          </motion.p>

          {/* Two Clear Options: Dive In (Clean Account) & Demo (Preloaded Sandbox) */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SWISS_SPRING, delay: 0.72 }}
            className="mt-10 flex flex-wrap items-center justify-center gap-4"
          >
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleDiveIn}
              className="px-8 py-4 rounded-full bg-[#FF3B00] text-white border-2 border-[#0A0A0A] font-mono font-bold text-sm uppercase tracking-wider flex items-center gap-2.5 hover:bg-[#0A0A0A] transition-colors"
            >
              <span>Dive In</span>
              <ArrowUpRight className="w-4 h-4" />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleDemo}
              disabled={busyDemo}
              className="px-8 py-4 rounded-full bg-[#FFFFFF] text-[#0A0A0A] border-2 border-[#0A0A0A] font-mono font-bold text-sm uppercase tracking-wider flex items-center gap-2.5 hover:bg-[#0A0A0A] hover:text-white transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>{busyDemo ? "Loading Demo..." : "Demo"}</span>
            </motion.button>
          </motion.div>
        </motion.div>
      </div>

      {/* Minimal Bottom Footer */}
      <div className="flex items-center justify-between px-2 text-[11px] font-mono text-neutral-500">
        <span>© 2026 LEDGERLY</span>
        <span>STOCKS • BUDGETING • SAVINGS • ZEN</span>
      </div>
    </div>
  );
}
