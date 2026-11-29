/** Charte unique du portail : fond crème, accents vert sauge, coins arrondis homogènes. */
export default {
  content: ["./web/index.html", "./web/src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        creme: { DEFAULT: "#FAF6EE", 50: "#FDFBF7", 100: "#FAF6EE", 200: "#F2EBDD", 300: "#E6DCC8" },
        encre: { DEFAULT: "#2B2A26", douce: "#6B675E", pale: "#9A958A" },
        sauge: { 50: "#EEF3EC", 100: "#DCE7D8", 500: "#5E7D58", 600: "#4C6847", 700: "#3D5439" },
        ambre: { 50: "#FBF3E4", 500: "#C8892E", 600: "#A9711F" },
        brique: { 50: "#FBEDEA", 500: "#B9533F", 600: "#9C4232" },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        titre: ["Fraunces", "Georgia", "serif"],
      },
      borderRadius: { carte: "1rem" },
      boxShadow: { carte: "0 1px 2px rgba(43,42,38,.04), 0 2px 8px rgba(43,42,38,.05)" },
    },
  },
  plugins: [],
};
