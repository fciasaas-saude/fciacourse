import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type FciaThemeMode = "light" | "dark";

type ThemeContextValue = {
  mode: FciaThemeMode;
  setMode: (mode: FciaThemeMode) => void;
  toggleMode: () => void;
};

const STORAGE_KEY = "fcia-theme";

const ThemeContext = createContext<ThemeContextValue>({
  mode: "dark",
  setMode: () => {},
  toggleMode: () => {},
});

export function ThemeProvider({
  children,
  defaultMode = "dark",
}: {
  children: ReactNode;
  defaultMode?: FciaThemeMode;
}) {
  const [mode, setModeState] = useState<FciaThemeMode>(() => {
    if (typeof window === "undefined") return defaultMode;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : defaultMode;
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", mode === "dark");
    window.localStorage.setItem(STORAGE_KEY, mode);
  }, [mode]);

  return (
    <ThemeContext.Provider
      value={{
        mode,
        setMode: setModeState,
        toggleMode: () => setModeState((prev) => (prev === "dark" ? "light" : "dark")),
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
