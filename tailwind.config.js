/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      // Every brand colour is a CSS variable ("R G B") defined per theme in
      // src/theme.css, so the whole look can change without touching
      // components. Keys are semantic despite the historic names:
      //   charcoal = surfaces (950 page … 500 strong line)
      //   parchment = ink (main text)
      //   gold = primary accent (300/400 = accent TEXT, 500 = fill, 600 = pressed)
      //   ember = secondary accent
      colors: {
        charcoal: {
          950: v("charcoal-950"),
          900: v("charcoal-900"),
          800: v("charcoal-800"),
          700: v("charcoal-700"),
          600: v("charcoal-600"),
          500: v("charcoal-500"),
        },
        gold: {
          300: v("gold-300"),
          400: v("gold-400"),
          500: v("gold-500"),
          600: v("gold-600"),
          950: v("gold-950"),
        },
        ember: {
          400: v("ember-400"),
          500: v("ember-500"),
          600: v("ember-600"),
        },
        parchment: v("parchment"),
        sand: v("sand"),
        success: v("success"),
        warning: v("warning"),
        info: v("info"),
        danger: v("danger"),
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
