import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        field: {
          900: "#0b2818",
          800: "#0f3a22",
          700: "#16532f",
        },
      },
    },
  },
  plugins: [],
};

export default config;
