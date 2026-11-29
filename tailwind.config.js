/** Charte « Nuit et ambre », reprise à l'identique de l'app Softr (blocs Habillage et Tableau de bord). */
export default {
  content: ["./web/index.html", "./web/src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Bleu nuit : barre latérale, titres, boutons secondaires actifs
        nuit: { DEFAULT: "#1E2340", texte: "#D9D4E3", doux: "#B9B4C7" },
        // Fond de page crème et nuances des cartes / bordures
        creme: { DEFAULT: "#FBF7F0", 50: "#FDFAF5", 100: "#FBF7F0", 200: "#F4EEE4", 300: "#ECE3D6", 400: "#E5DACB", 500: "#D8CCBB" },
        // Texte : bleu nuit, gris violacé, gris pâle
        encre: { DEFAULT: "#1E2340", moyen: "#4A4458", douce: "#6B6577", pale: "#A39C8F", trait: "#B3AA9C" },
        // Ambre : couleur principale (boutons, accents)
        accent: { 50: "#FDEBD3", 100: "#FDEBD3", 200: "#F1D9B8", 300: "#F3C58B", 500: "#B35A14", 600: "#B35A14", 700: "#9A5512", 800: "#7A4508" },
        // Jaune chaud (anniversaires, « pas encore pointé »)
        soleil: { 50: "#FFF4E0", 100: "#FFF4E6", 500: "#B46A00", 600: "#8A5300" },
        // Rouge brique : erreurs, heures négatives, refus
        brique: { 50: "#FCE8E3", 500: "#A23B22", 600: "#A23B22", 700: "#B42318" },
        // Vert : validé, en poste
        vert: { 50: "#E6F4EA", 200: "#BFE3C9", 700: "#1E6B34" },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        titre: ["Inter", "system-ui", "sans-serif"],
      },
      borderRadius: { carte: "16px" },
      boxShadow: {
        carte: "0 1px 2px rgba(30,35,64,0.04), 0 8px 24px rgba(30,35,64,0.06)",
        une: "0 12px 32px rgba(30,35,64,0.18)",
      },
    },
  },
  plugins: [],
};
