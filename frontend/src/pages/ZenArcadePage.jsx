import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Volume2, VolumeX, Cpu, Wind, Sparkles, Play } from "lucide-react";
import { apiFetch } from "../api/client";
import { BentoCard } from "../components/MotionPrimitives";
import { useAuth } from "../context/AuthContext";

function playChime(freq = 440, muted = false, type = "sine", duration = 0.1) {
  if (muted || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!window._vantageAudio) window._vantageAudio = new AudioCtx();
    const ctx = window._vantageAudio;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {}
}

const MEMORY_PADS = [
  { id: 0, label: "OBSIDIAN", bg: "bg-[#14171F] text-white", freq: 330 },
  { id: 1, label: "SAND GOLD", bg: "bg-[#F5D293] text-[#0A0A0A]", freq: 440 },
  { id: 2, label: "ELECTRIC", bg: "bg-[#FF3B00] text-white", freq: 554 },
  { id: 3, label: "SWISS WHITE", bg: "bg-[#FFFFFF] text-[#0A0A0A]", freq: 659 },
];

export default function ZenArcadePage() {
  const { user, setUser } = useAuth();
  const [mode, setMode] = useState("miner"); // miner | memory | breath
  const [muted, setMuted] = useState(false);
  const [coins, setCoins] = useState(user?.zen_coins ?? 0);
  const [combo, setCombo] = useState(1);

  // Canvas refs for Block Smash
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const blocksRef = useRef([]);

  // Color Memory (Simon Pulse) state
  const [sequence, setSequence] = useState([]);
  const [userStep, setUserStep] = useState(0);
  const [activePad, setActivePad] = useState(null);
  const [memStatus, setMemStatus] = useState("Press START GAME, watch the pads flash, then repeat the order!");
  const [memPlaying, setMemPlaying] = useState(false);
  const [isShowingSeq, setIsShowingSeq] = useState(false);

  // 4-7-8 Breathwork
  const [breathPhase, setBreathPhase] = useState({ label: "BREATHE IN", sec: 4 });

  const syncCoins = async (delta) => {
    setCoins((c) => Math.max(0, c + delta));
    try {
      const res = await apiFetch("/api/auth/zen-coins", {
        method: "POST",
        body: JSON.stringify({ delta }),
      });
      if (setUser && user) setUser({ ...user, zen_coins: res.zen_coins });
    } catch {}
  };

  const initBlocks = () => {
    const colors = ["#0A0A0A", "#F5D293", "#FF3B00"];
    const grid = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 7; c++) {
        const typeIdx = Math.random() < 0.2 ? 2 : Math.random() < 0.45 ? 1 : 0;
        grid.push({
          x: 24 + c * 76,
          y: 24 + r * 64,
          w: 66,
          h: 52,
          hp: typeIdx + 1,
          color: colors[typeIdx],
          reward: typeIdx === 2 ? 15 : typeIdx === 1 ? 8 : 3,
        });
      }
    }
    blocksRef.current = grid;
  };

  useEffect(() => {
    initBlocks();
  }, []);

  // 60FPS Block Smash Canvas
  useEffect(() => {
    if (mode !== "miner") return;
    let raf;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = "rgba(10,10,10,0.06)";
        ctx.lineWidth = 1;
        for (let gx = 0; gx < canvas.width; gx += 38) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, canvas.height);
          ctx.stroke();
        }

        blocksRef.current.forEach((b) => {
          if (b.hp <= 0) return;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.roundRect(b.x, b.y, b.w, b.h, 10);
          ctx.fill();
          ctx.strokeStyle = "#0A0A0A";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = b.color === "#F5D293" ? "#0A0A0A" : "#FFFFFF";
          ctx.font = "bold 11px JetBrains Mono, monospace";
          ctx.fillText(`${b.hp} TAP${b.hp > 1 ? "S" : ""}`, b.x + 12, b.y + 24);
          ctx.font = "10px JetBrains Mono, monospace";
          ctx.fillText(`+${b.reward}`, b.x + 22, b.y + 40);
        });

        particlesRef.current = particlesRef.current.filter((p) => p.life > 0);
        particlesRef.current.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.22;
          p.life -= 0.03;
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, 6, 6);
          ctx.globalAlpha = 1;
        });
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);

    let hit = false;
    blocksRef.current.forEach((b) => {
      if (b.hp > 0 && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        hit = true;
        b.hp -= 1;
        for (let i = 0; i < 10; i++) {
          particlesRef.current.push({
            x: mx,
            y: my,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.7) * 6,
            life: 1,
            color: b.color === "#0A0A0A" ? "#FF3B00" : b.color,
          });
        }
        if (b.hp <= 0) {
          playChime(500 + combo * 35, muted, "sine", 0.12);
          syncCoins(b.reward * combo);
          setCombo((c) => Math.min(6, c + 1));
        } else {
          playChime(280, muted, "triangle", 0.06);
        }
      }
    });
    if (!hit) setCombo(1);
    if (blocksRef.current.every((b) => b.hp <= 0)) {
      initBlocks();
    }
  };

  // Color Memory logic
  const playSequence = async (seq) => {
    setIsShowingSeq(true);
    setMemStatus("Watch carefully...");
    for (let i = 0; i < seq.length; i++) {
      await new Promise((r) => setTimeout(r, 420));
      const padId = seq[i];
      setActivePad(padId);
      playChime(MEMORY_PADS[padId].freq, muted, "sine", 0.25);
      await new Promise((r) => setTimeout(r, 380));
      setActivePad(null);
    }
    setIsShowingSeq(false);
    setMemStatus(`Your turn! Tap ${seq.length} pad${seq.length > 1 ? "s" : ""} in order.`);
  };

  const startMemoryGame = () => {
    const first = [Math.floor(Math.random() * 4)];
    setSequence(first);
    setUserStep(0);
    setMemPlaying(true);
    playSequence(first);
  };

  const handlePadTap = (padId) => {
    if (!memPlaying || isShowingSeq) return;
    setActivePad(padId);
    playChime(MEMORY_PADS[padId].freq, muted, "sine", 0.18);
    setTimeout(() => setActivePad(null), 200);

    if (padId !== sequence[userStep]) {
      setMemPlaying(false);
      setMemStatus(`Oops! Wrong pad. You reached Round ${sequence.length}. Press START GAME to try again.`);
      playChime(160, muted, "sawtooth", 0.25);
      return;
    }

    const nextStep = userStep + 1;
    if (nextStep === sequence.length) {
      syncCoins(15);
      const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
      setSequence(nextSeq);
      setUserStep(0);
      setMemStatus(`Nice! +15 Zen Coins. Next round (${nextSeq.length} steps)...`);
      setTimeout(() => playSequence(nextSeq), 750);
    } else {
      setUserStep(nextStep);
    }
  };

  // 4-7-8 Breathwork countdown
  useEffect(() => {
    if (mode !== "breath") return;
    const phases = [
      { label: "BREATHE IN", dur: 4 },
      { label: "HOLD BREATH", dur: 7 },
      { label: "BREATHE OUT", dur: 8 },
    ];
    let pIdx = 0;
    let rem = phases[0].dur;
    setBreathPhase({ label: phases[0].label, sec: rem });
    const id = setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        pIdx = (pIdx + 1) % phases.length;
        rem = phases[pIdx].dur;
      }
      setBreathPhase({ label: phases[pIdx].label, sec: rem });
    }, 1000);
    return () => clearInterval(id);
  }, [mode]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-[12px]">
      {/* LEFT SIDEBAR */}
      <div className="lg:col-span-3 bg-[#FFFFFF] rounded-[20px] p-5 flex flex-col justify-between">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">
            LEDGERLY — ZEN ARCADE
          </div>
          <h1 className="mt-3 font-display text-2xl tracking-[-0.04em] leading-tight">
            STRESS-RELIEF ARCADE
          </h1>
          <p className="mt-2.5 text-xs text-neutral-600 leading-relaxed">
            Simple, relaxing mini-games to clear your head after checking markets or budgets.
          </p>

          <div className="mt-5 p-4 rounded-[16px] bg-[#F5D293] border border-[#0A0A0A]">
            <div className="text-[10px] font-mono font-bold uppercase">HOW TO PLAY</div>
            {mode === "miner" && (
              <p className="mt-1.5 text-xs leading-relaxed">
                Click any block on the board to break it. Black takes <b>1 tap (+3)</b>, Gold takes <b>2 taps (+8)</b>, and Orange takes <b>3 taps (+15)</b>. Don&apos;t miss to keep your Combo multiplier!
              </p>
            )}
            {mode === "memory" && (
              <p className="mt-1.5 text-xs leading-relaxed">
                Press <b>START GAME</b>. Watch which colored tiles flash, then click them in the <b>exact same order</b>. Each round wins <b>+15 Zen Coins</b>!
              </p>
            )}
            {mode === "breath" && (
              <p className="mt-1.5 text-xs leading-relaxed">
                Follow the orange circle: <b>Breathe In (4s)</b>, <b>Hold (7s)</b>, and <b>Breathe Out (8s)</b> to reset stress in 60 seconds.
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[#0A0A0A]/15 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono uppercase text-neutral-500">ZEN COINS</div>
            <div className="font-display text-3xl text-[#FF3B00] tabular-nums">{coins}</div>
          </div>
          <button
            onClick={() => setMuted((m) => !m)}
            className="w-10 h-10 rounded-full border border-[#0A0A0A] flex items-center justify-center hover:bg-[#F5D293]"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* CENTER STAGE */}
      <div className="lg:col-span-9 flex flex-col gap-[12px]">
        <div className="bg-[#FFFFFF] rounded-[20px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "miner", label: "1. BLOCK SMASH", icon: Cpu },
              { id: "memory", label: "2. COLOR MEMORY", icon: Sparkles },
              { id: "breath", label: "3. CALM BREATHING", icon: Wind },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`px-4 py-2 rounded-full text-xs font-mono font-bold uppercase border flex items-center gap-2 transition-colors ${
                    mode === m.id ? "bg-[#0A0A0A] text-white border-[#0A0A0A]" : "border-[#0A0A0A]/25 hover:border-[#0A0A0A]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>
          {mode === "miner" && (
            <span className="px-3.5 py-1 rounded-full bg-[#FF3B00] text-white text-xs font-mono font-bold">
              STREAK COMBO: x{combo}
            </span>
          )}
        </div>

        <BentoCard
          layoutId="zen-card"
          className="bg-[#F5D293] text-[#0A0A0A] p-6 border border-[#0A0A0A] flex-1 flex flex-col justify-center"
        >
          {mode === "miner" && (
            <div className="space-y-3">
              <canvas
                ref={canvasRef}
                width={580}
                height={290}
                onClick={handleCanvasClick}
                className="w-full rounded-[16px] border-2 border-[#0A0A0A] cursor-pointer bg-white"
              />
              <div className="flex justify-between text-xs font-mono">
                <span>Tap blocks to earn Zen Coins</span>
                <button onClick={initBlocks} className="underline font-bold hover:text-[#FF3B00]">
                  New Board
                </button>
              </div>
            </div>
          )}

          {mode === "memory" && (
            <div className="flex flex-col items-center space-y-6 py-4">
              <div className="flex flex-wrap items-center justify-between w-full max-w-md gap-3">
                <span className="font-mono text-xs font-bold">
                  ROUND: {sequence.length || 0}
                </span>
                <button
                  onClick={startMemoryGame}
                  className="px-5 py-2 rounded-full bg-[#FF3B00] text-white border border-[#0A0A0A] text-xs font-mono font-bold uppercase flex items-center gap-1.5 hover:bg-[#0A0A0A] transition-colors"
                >
                  <Play className="w-3.5 h-3.5" /> START GAME
                </button>
              </div>

              <div className="text-xs font-mono font-bold text-center bg-white px-4 py-2 rounded-full border border-[#0A0A0A]">
                {memStatus}
              </div>

              <div className="grid grid-cols-2 gap-4 w-full max-w-sm">
                {MEMORY_PADS.map((pad) => {
                  const lit = activePad === pad.id;
                  return (
                    <motion.button
                      key={pad.id}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => handlePadTap(pad.id)}
                      className={`h-28 rounded-[18px] border-2 border-[#0A0A0A] font-display text-sm tracking-wide transition-all ${pad.bg} ${
                        lit ? "ring-4 ring-[#FF3B00] scale-105 brightness-125" : "opacity-90"
                      }`}
                    >
                      {pad.label}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}

          {mode === "breath" && (
            <div className="flex flex-col items-center justify-center py-10 space-y-6">
              <div className="font-mono text-xs font-bold uppercase tracking-widest">
                4-7-8 GUIDED RELAXATION
              </div>
              <motion.div
                animate={{
                  scale: breathPhase.label === "BREATHE IN" ? 1.3 : breathPhase.label === "HOLD BREATH" ? 1.3 : 0.92,
                }}
                transition={{ duration: 1, ease: "easeInOut" }}
                className="w-44 h-44 rounded-full bg-[#FF3B00] border-4 border-[#0A0A0A] flex flex-col items-center justify-center text-white text-center p-4"
              >
                <span className="font-display text-base">{breathPhase.label}</span>
                <span className="font-mono text-3xl font-bold mt-1 tabular-nums">{breathPhase.sec}s</span>
              </motion.div>
            </div>
          )}
        </BentoCard>
      </div>
    </div>
  );
}
