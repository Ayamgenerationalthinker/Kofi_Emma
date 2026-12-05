/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Abele Drums Coach palette — the exact named colors from the
        // product's visual-direction spec. Existing scale keys (charcoal/
        // gold/parchment) are kept as-is (28 files already reference them)
        // so this is a value swap, not a rename.
        // "Stage night" (2026-12-05): the darks are warmed from neutral
        // grey toward a stage at night, so every surface sits under the
        // same amber light. Same keys, warmer values.
        charcoal: {
          950: "#0B0907", // Stage black
          900: "#16110D", // Panel
          800: "#211912", // Raised
          700: "#2E241B",
          600: "#43362A",
        },
        gold: {
          400: "#F2C45C", // Amber Highlight
          500: "#D9A441", // Abele Gold
          600: "#B88328",
        },
        ember: {
          400: "#F0814D",
          500: "#E0612B", // Ember — heat accent next to gold
          600: "#B9461A",
        },
        parchment: "#F5F1E8", // Warm Ivory
        sand: "#A9A398", // Muted Sand
        success: "#6FAF7B", // Muted Green
        danger: "#C96B63", // Muted Red
      },
      fontFamily: {
        // Bundled with the app (@fontsource) so they work offline.
        sans: ["Inter Variable", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Bricolage Grotesque Variable", "Inter Variable", "sans-serif"],
      },
    },
  },
  plugins: [],
};
