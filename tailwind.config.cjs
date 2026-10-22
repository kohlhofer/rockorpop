/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    // HTML the page builder writes after Vite, and the guides it reads
    "./scripts/**/*.mjs",
    "./content/**/*.html",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
} 