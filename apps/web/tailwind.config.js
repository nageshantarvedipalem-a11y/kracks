const preset = require("@kracs/design-tokens/preset");

/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [preset],
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {},
  },
  plugins: [],
};
