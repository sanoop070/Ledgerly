import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";

export const SWISS_SPRING = {
  type: "spring",
  stiffness: 380,
  damping: 32,
  mass: 0.8,
};

export function AnimatedNumber({ value, prefix = "", suffix = "", decimals = 0, className = "" }) {
  const [display, setDisplay] = useState(value || 0);

  useEffect(() => {
    const start = display;
    const end = Number(value) || 0;
    if (start === end) return;
    const duration = 420;
    const startTime = performance.now();
    let frame;

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(start + (end - start) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const formatted = Number(display).toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return <span className={`tabular-nums ${className}`}>{prefix}{formatted}{suffix}</span>;
}

export function BentoCard({
  children,
  className = "",
  layoutId,
  onClick,
  hoverable = false,
}) {
  return (
    <motion.div
      layoutId={layoutId}
      onClick={onClick}
      transition={SWISS_SPRING}
      whileHover={hoverable ? { y: -2 } : undefined}
      whileTap={onClick ? { scale: 0.985 } : undefined}
      className={`rounded-[20px] ${onClick ? "cursor-pointer" : ""} ${className}`}
    >
      {children}
    </motion.div>
  );
}
