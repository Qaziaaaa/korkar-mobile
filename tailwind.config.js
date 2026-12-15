/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter_400Regular"],
      },
      colors: {
        navy: "#123B5D",
        teal: {
          DEFAULT: "#0F766E",
          dark: "#115E59",
          light: "rgba(15, 118, 110, 0.1)",
        },
        orange: "#F59E0B",
        background: "#F8FAFC",
        foreground: "#172033",
        card: {
          DEFAULT: "#FFFFFF",
          foreground: "#172033",
        },
        primary: {
          DEFAULT: "#0F766E",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#E2F3F4",
          foreground: "#172033",
        },
        muted: {
          DEFAULT: "#EEF2F7",
          foreground: "#64748B",
        },
        accent: {
          DEFAULT: "#FEF3E2",
          foreground: "#172033",
        },
        destructive: "#DC2626",
        border: "#E2E8F0",
        input: "#E2E8F0",
        success: "#16A34A",
        error: "#DC2626",
        status: {
          pending: "#F59E0B",
          accepted: "#0F766E",
          active: "#0F766E",
          inProgress: "#123B5D",
          completed: "#16A34A",
          paid: "#16A34A",
          cancelled: "#DC2626",
          rejected: "#DC2626",
        },
        brand: {
          top: "#1B3B36",
          topborder: "#2A4D47",
          hero: "#1F4B3F",
          herodark: "#163E34",
          accent: "#5BBB7B",
          dark: "#0E2923",
          worker: "#D97706",
        },
      },
    },
  },
  plugins: [],
};

