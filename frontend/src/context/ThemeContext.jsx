import React, { createContext, useContext, useEffect, useLayoutEffect, useState } from "react";
import { startLightTheme } from "./lightTheme";

const ThemeContext = createContext();
export const useTheme = () => useContext(ThemeContext);

const KEY = "cyberpunk_theme";

export function ThemeProvider({ children }) {
  // remembered choice, else follow the OS setting
  // Cinema sites are dark by default; only a saved choice overrides it.
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(KEY);
    return saved === "light" ? "light" : "dark";
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("light", theme === "light");
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    localStorage.setItem(KEY, theme);
  }, [theme]);

  useLayoutEffect(() => (theme === "light" ? startLightTheme() : undefined), [theme]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, isLight: theme === "light" }}>
      {children}
    </ThemeContext.Provider>
  );
}