import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { SWISS_SPRING } from "../components/MotionPrimitives";

export default function LoginPage() {
  const { login, register, demoLogin } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // login | register
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleModal, setGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleName, setGoogleName] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") await login(email, password);
      else await register(fullName, email, password);
      navigate("/hub");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    setBusy(true);
    setError("");
    try {
      await demoLogin();
      navigate("/hub");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: googleEmail, full_name: googleName || googleEmail.split("@")[0] }),
      });
      if (!res.ok) throw new Error("Google sign-in failed");
      const data = await res.json();
      localStorage.setItem("vantage_token", data.access_token);
      window.location.href = "/hub";
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] p-3 md:p-5 flex flex-col justify-between gap-[12px]">
      <div className="bg-[#FFFFFF] rounded-[20px] px-6 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 text-xs font-mono font-bold uppercase hover:text-[#FF3B00]">
          <ArrowLeft className="w-4 h-4" /> BACK TO LANDING
        </Link>
        <div className="flex items-baseline gap-1">
          <span className="font-display text-2xl tracking-[-0.04em] font-black">Ledgerly</span>
          <span className="text-[#FF3B00] font-display text-xl">®</span>
        </div>
        <span className="hidden sm:inline text-[11px] font-mono text-neutral-500">JWT SECURED AUTH</span>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SWISS_SPRING}
          className="w-full max-w-md bg-[#F5D293] border border-[#0A0A0A] rounded-[20px] p-6 md:p-8 space-y-6"
        >
          <div className="flex items-center justify-between pb-4 border-b border-[#0A0A0A]">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest">ACCOUNT ACCESS</div>
              <h1 className="font-display text-2xl mt-1">
                {mode === "login" ? "SIGN IN TO LEDGERLY" : "CREATE YOUR ACCOUNT"}
              </h1>
            </div>
            <ShieldCheck className="w-6 h-6 text-[#0A0A0A]" />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 py-2 rounded-full text-xs font-mono font-bold uppercase border border-[#0A0A0A] ${
                mode === "login" ? "bg-[#0A0A0A] text-white" : "bg-white text-[#0A0A0A]"
              }`}
            >
              SIGN IN
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 py-2 rounded-full text-xs font-mono font-bold uppercase border border-[#0A0A0A] ${
                mode === "register" ? "bg-[#0A0A0A] text-white" : "bg-white text-[#0A0A0A]"
              }`}
            >
              CREATE ACCOUNT
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "register" && (
              <input
                type="text"
                required
                placeholder="Your Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-3 rounded-full bg-white border border-[#0A0A0A] text-xs focus:outline-none"
              />
            )}
            <input
              type="email"
              required
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-full bg-white border border-[#0A0A0A] text-xs focus:outline-none"
            />
            <input
              type="password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-full bg-white border border-[#0A0A0A] text-xs focus:outline-none"
            />
            {error && (
              <div className="p-2.5 rounded-[12px] bg-[#FF3B00] text-white text-xs font-mono">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-full bg-[#FF3B00] text-white border border-[#0A0A0A] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#0A0A0A] transition-colors"
            >
              <span>{busy ? "PLEASE WAIT..." : mode === "login" ? "ENTER WORKSPACE" : "CREATE & ENTER"}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </form>

          <button
            type="button"
            onClick={() => setGoogleModal(true)}
            className="w-full py-3 rounded-full bg-[#FFFFFF] text-[#0A0A0A] border border-[#0A0A0A] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2.5 hover:bg-[#0A0A0A] hover:text-white transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"/>
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"/>
              <path fill="#FBBC05" d="M5.3 14.8c-.2-.8-.4-1.8-.4-2.8s.2-2 .4-2.8L1.6 6.4C.6 8.1 0 10 0 12s.6 3.9 1.6 5.6l3.7-2.8z"/>
              <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 20.4 7.4 23 12 23z"/>
            </svg>
            <span>SIGN IN WITH GOOGLE</span>
          </button>

          {googleModal && (
            <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
              <form
                onSubmit={handleGoogleSubmit}
                className="w-full max-w-sm bg-[#FFFFFF] border-2 border-[#0A0A0A] rounded-[20px] p-6 space-y-3"
              >
                <div className="font-display text-lg">SIGN IN WITH GOOGLE</div>
                <p className="text-xs text-neutral-600">
                  Enter your Google account email to sign in to your private Ledgerly workspace.
                </p>
                <input
                  type="email"
                  required
                  placeholder="yourname@gmail.com"
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-full border border-[#0A0A0A] text-xs"
                />
                <input
                  type="text"
                  placeholder="Display Name (optional)"
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-full border border-[#0A0A0A] text-xs"
                />
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setGoogleModal(false)}
                    className="flex-1 py-2.5 rounded-full border border-[#0A0A0A] text-xs font-mono font-bold uppercase"
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-2.5 rounded-full bg-[#FF3B00] text-white border border-[#0A0A0A] text-xs font-mono font-bold uppercase"
                  >
                    CONTINUE
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="pt-4 border-t border-[#0A0A0A]/25 text-[11px] font-mono text-center text-neutral-700">
            Your account starts completely clean—add your own cards, stocks, and goals inside.
          </div>
        </motion.div>
      </div>
    </div>
  );
}
