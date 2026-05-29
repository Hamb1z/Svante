import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { storage } from "@/src/utils/storage";

export type Mode = "light" | "dark";

export const LIGHT = {
  bg: "#FFFFFF", bgSoft: "#F7F7F8", text: "#0A0A0A", textSub: "#52525B",
  accent: "#0055FF", accentHover: "#0033AA", green: "#10B981", orange: "#F59E0B",
  red: "#EF4444", border: "#E4E4E7", cardDark: "#0A0A0A",
};

export const DARK = {
  bg: "#0A0A0A", bgSoft: "#1A1A1A", text: "#FFFFFF", textSub: "#A1A1AA",
  accent: "#3B82F6", accentHover: "#60A5FA", green: "#10B981", orange: "#F59E0B",
  red: "#EF4444", border: "#27272A", cardDark: "#000000",
};

type Ctx = { mode: Mode; C: typeof LIGHT; toggle: () => void; setMode: (m: Mode) => void };
const ThemeCtx = createContext<Ctx | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>("light");

  useEffect(() => {
    (async () => {
      const saved = await storage.getItem("themeMode", "light");
      if (saved === "dark" || saved === "light") setModeState(saved);
    })();
  }, []);

  function setMode(m: Mode) {
    setModeState(m);
    storage.setItem("themeMode", m).catch(() => {});
  }
  function toggle() { setMode(mode === "light" ? "dark" : "light"); }

  const C = mode === "dark" ? DARK : LIGHT;
  return <ThemeCtx.Provider value={{ mode, C, toggle, setMode }}>{children}</ThemeCtx.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

// Backward compat: legacy `C` import keeps working (light palette) for screens not yet themed
export const C = LIGHT;
export const R = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };
export const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
