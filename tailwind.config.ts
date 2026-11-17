import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,js,jsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fff6ed",
          100: "#ffe9d5",
          200: "#fecfab",
          300: "#fdac74",
          400: "#fb7f3b",
          500: "#f5821f",
          600: "#e06011",
          700: "#b9470f",
          800: "#943914",
          900: "#783214",
        },
        navy: {
          700: "#1f3355",
          800: "#17263f",
          900: "#101b2e",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
