/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'zadankai': '#ef4444',    // Rosso
        'recitazione': '#eab308', // Giallo/Oro
        'org': '#3b82f6',         // Blu
      }
    },
  },
  plugins: [],
}