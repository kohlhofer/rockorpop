/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    // HTML the tape page builder writes after Vite
    "./scripts/**/*.mjs",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
} 