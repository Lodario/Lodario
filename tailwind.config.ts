import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Original neutrals by default; only the coach experiment overrides them.
        white: "rgb(var(--design-white-rgb, 255 255 255) / <alpha-value>)",
        gray: {
          50: "rgb(var(--design-gray-50-rgb, 249 250 251) / <alpha-value>)",
          100: "rgb(var(--design-gray-100-rgb, 243 244 246) / <alpha-value>)",
          200: "rgb(var(--design-gray-200-rgb, 229 231 235) / <alpha-value>)",
          300: "rgb(var(--design-gray-300-rgb, 209 213 219) / <alpha-value>)",
          400: "rgb(var(--design-gray-400-rgb, 156 163 175) / <alpha-value>)",
          500: "rgb(var(--design-gray-500-rgb, 107 114 128) / <alpha-value>)",
          600: "rgb(var(--design-gray-600-rgb, 75 85 99) / <alpha-value>)",
          700: "rgb(var(--design-gray-700-rgb, 55 65 81) / <alpha-value>)",
          800: "rgb(var(--design-gray-800-rgb, 31 41 55) / <alpha-value>)",
          900: "rgb(var(--design-gray-900-rgb, 17 24 39) / <alpha-value>)",
          950: "rgb(var(--design-gray-950-rgb, 3 7 18) / <alpha-value>)",
        },
        background: "var(--background)",
        foreground: "var(--foreground)",
        accent: {
          primary: "var(--accent-primary)",
          secondary: "var(--accent-secondary)",
          tertiary: "var(--accent-tertiary)",
        },
        status: {
          green: "var(--status-green)",
          yellow: "var(--status-yellow)",
          orange: "var(--status-orange)",
          red: "var(--status-red)",
        },
        metric: {
          readiness: "var(--metric-readiness)",
          energy: "var(--metric-energy)",
          fatigue: "var(--metric-fatigue)",
          stress: "var(--metric-stress)",
          sleep: "var(--metric-sleep-score)",
          load: "var(--metric-load)",
        }
      },
    },
  },
  plugins: [],
};
export default config;
