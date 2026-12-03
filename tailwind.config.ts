import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      borderRadius: {
        none: "0px",
        sm: "4px",
        DEFAULT: "6px",
        md: "6px",
        lg: "8px",
        xl: "12px",
        "2xl": "14px",
        full: "9999px",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "sans-serif",
        ],
      },
      colors: {
        apple: {
          canvas: "#F5F5F7",
          blue: "#0071E3",
          blueDark: "#0A84FF",
        },
      },
      letterSpacing: {
        tightHeading: "-0.02em",
      },
    },
  },
  plugins: [],
};

export default config;
