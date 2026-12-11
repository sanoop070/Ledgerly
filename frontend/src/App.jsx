import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { apiFetch } from "./api/client";
import Navbar from "./components/Navbar";
import AICopilotDrawer from "./components/AICopilotDrawer";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import CommandHub from "./pages/CommandHub";
import StocksPage from "./pages/StocksPage";
import BudgetPage from "./pages/BudgetPage";
import SavingsPage from "./pages/SavingsPage";
import ZenArcadePage from "./pages/ZenArcadePage";

function ProtectedShell() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [pendingQuery, setPendingQuery] = useState("");
  const [netWorth, setNetWorth] = useState(0);

  useEffect(() => {
    if (!user) return;
    apiFetch("/api/dashboard/summary")
      .then((res) => setNetWorth(res.net_worth ?? 0))
      .catch(() => {});
  }, [user, location.pathname]);

  const handleAskAI = (q) => {
    setPendingQuery(q);
    setCopilotOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center text-[#F5D293] font-mono text-xs uppercase">
        BOOTING VANTAGE OS...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  const activePage = location.pathname.replace("/", "") || "hub";

  return (
    <div className="min-h-screen bg-[#000000] p-3 md:p-4 flex flex-col gap-[12px]">
      <Navbar netWorth={netWorth} onOpenCopilot={() => setCopilotOpen(true)} onAskAI={handleAskAI} />
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            <Routes location={location}>
              <Route
                path="/hub"
                element={
                  <CommandHub
                    onOpenCopilot={() => setCopilotOpen(true)}
                    onNetWorthUpdate={setNetWorth}
                  />
                }
              />
              <Route
                path="/stocks"
                element={<StocksPage onOpenCopilot={() => setCopilotOpen(true)} />}
              />
              <Route
                path="/budget"
                element={<BudgetPage onOpenCopilot={() => setCopilotOpen(true)} />}
              />
              <Route
                path="/savings"
                element={<SavingsPage onOpenCopilot={() => setCopilotOpen(true)} />}
              />
              <Route path="/zen" element={<ZenArcadePage />} />
              <Route path="*" element={<Navigate to="/hub" replace />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </main>
      <AICopilotDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        activePage={activePage}
        initialQuery={pendingQuery}
        onClearInitialQuery={() => setPendingQuery("")}
      />
    </div>
  );
}

function RootRouter() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center text-[#F5D293] font-mono text-xs uppercase">
        INITIALIZING TERMINAL...
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={user && !user.is_demo ? <Navigate to="/hub" replace /> : <LoginPage />} />
      <Route path="/*" element={<ProtectedShell />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <RootRouter />
      </BrowserRouter>
    </AuthProvider>
  );
}
