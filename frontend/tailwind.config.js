/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#000000",
        swiss: "#FFFFFF",
        sand: "#F5D293",
        electric: "#FF3B00",
        ink: "#0A0A0A",
        obsidian: "#14171F",
      },
      fontFamily: {
        display: ['"Archivo Black"', '"Inter Tight"', "sans-serif"],
        sans: ['"Inter Tight"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      borderRadius: {
        bento: "20px",
      },
    },
  },
  plugins: [],
}
