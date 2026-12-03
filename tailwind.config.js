/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./lib/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#fdfcf8",
          100: "#faf8f2",
          200: "#f3efe4",
          300: "#eae3d1",
        },
        sage: {
          50: "#f0f4ec",
          100: "#e2eadd",
          200: "#c6d6bd",
          300: "#a3bd96",
          400: "#7d9c6e",
          500: "#5f7f52",
          600: "#4a6541",
          700: "#3c5236",
          800: "#323f2e",
        },
        ink: "#2b2620",
        mutedink: "#6f675c",
      },
      fontFamily: {
        sans: ["system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        hand: ["Caveat", "cursive"],
      },
      borderRadius: {
        card: "1rem",
      },
    },
  },
  plugins: [],
};
