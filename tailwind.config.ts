import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        black: "#000000",
        white: "#ffffff",
        sapphire: {
          black: "#000000",
          ink: "#222222",
          charcoal: "#333333",
          muted: "#666666",
          strike: "#999999",
          border: "#e5e5e5",
          footer: "#f6f6f8",
          surface: "#f9f9f9",
          sale: "#d22b2b",
        },
        cream: {
          DEFAULT: "#faf9f6",
          100: "#faf9f6",
          200: "#f5f3ee",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-montserrat)",
          "Montserrat",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        serif: [
          "var(--font-cormorant)",
          "Cormorant Garamond",
          "Georgia",
          "serif",
        ],
      },
      aspectRatio: {
        "product-card": "5 / 6",
        "3/4": "3 / 4",
        "5/6": "5 / 6",
      },
    },
  },
  plugins: [],
};

export default config;
