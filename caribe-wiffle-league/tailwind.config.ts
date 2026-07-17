import type { Config } from "tailwindcss";

// Paleta de la liga: oscuro + neón azul/rojo, tomada del reporte
// impreso original. Únicos valores de marca — todo lo demás en la
// UI se compone a partir de estos tokens.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        liga: {
          bg: "#05070d",
          surface: "#0d1220",
          surface2: "#141c2e",
          border: "#212c42",
          muted: "#8b96ac",
        },
        neon: {
          blue: "#22d3ee",
          "blue-dim": "#0e7490",
          red: "#ff3b5c",
          "red-dim": "#7f1d2e",
        },
      },
      boxShadow: {
        "neon-blue": "0 0 12px rgba(34, 211, 238, 0.55)",
        "neon-red": "0 0 12px rgba(255, 59, 92, 0.55)",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
