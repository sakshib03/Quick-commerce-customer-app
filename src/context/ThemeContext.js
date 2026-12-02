import React, { createContext, useContext, useState } from "react";
import { useColorScheme } from "react-native";
import { LIGHT_COLORS, DARK_COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS } from "../constants/theme";

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  // Default to light for bright grocery aesthetic, allow instant toggle or system follow
  const [mode, setMode] = useState(systemScheme === "dark" ? "dark" : "light");

  const isDark = mode === "dark";
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const toggleTheme = () => {
    setMode((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return (
    <ThemeContext.Provider
      value={{
        mode,
        setMode,
        isDark,
        toggleTheme,
        colors,
        spacing: SPACING,
        radius: RADIUS,
        typography: TYPOGRAPHY,
        shadows: SHADOWS,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
