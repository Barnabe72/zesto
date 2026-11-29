// Génère toutes les icônes de l'app à partir du logo officiel (web/public/brand/logo-512.png).
// Usage : node scripts/icons.mjs
import sharp from "sharp";

const SRC = "web/public/brand/logo-512.png";
const OUT = "web/public/icons";
const CREME = "#FAF6EE";

// Logo centré sur fond crème, avec une marge (ratio = part du carré occupée par le logo)
async function surFond(taille, ratio, fichier) {
  const logo = await sharp(SRC).resize(Math.round(taille * ratio)).png().toBuffer();
  await sharp({ create: { width: taille, height: taille, channels: 4, background: CREME } })
    .composite([{ input: logo, gravity: "center" }])
    .png()
    .toFile(`${OUT}/${fichier}`);
}

await surFond(192, 0.9, "icon-192.png");
await surFond(512, 0.9, "icon-512.png");
await surFond(512, 0.72, "icon-maskable-512.png"); // zone de sécurité Android
await surFond(180, 0.88, "apple-touch-icon.png");
await surFond(48, 0.94, "favicon-48.png");
// Badge Android : silhouette blanche du logo (seul le canal alpha compte)
const alpha = await sharp(SRC).resize(96).ensureAlpha().extractChannel("alpha").toBuffer();
await sharp({ create: { width: 96, height: 96, channels: 3, background: "#ffffff" } })
  .joinChannel(alpha, { raw: undefined })
  .png()
  .toFile(`${OUT}/badge-96.png`);
console.log("Icônes générées dans", OUT);
