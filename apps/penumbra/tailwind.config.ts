import type { Config } from "tailwindcss";
const c = (v: string) => `rgb(var(--${v}) / <alpha-value>)`;
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.ts"],
  theme: {
    extend: {
      colors: { bg: c("bg"), surface: c("surface"), raised: c("raised"), line: c("line"), ink: c("ink"), muted: c("muted"), gold: c("gold"), violet: c("violet"), crimson: c("crimson"), blue: c("blue"), accent: c("accent") },
      fontFamily: { sans: ['"Hanken Grotesk Variable"', "system-ui", "sans-serif"], display: ["Gloock", "Georgia", "serif"] },
      maxWidth: { page: "76rem", prose: "40rem" },
    },
  },
  plugins: [],
} satisfies Config;
