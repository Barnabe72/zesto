import express from "express";
import cookieParser from "cookie-parser";
import path from "node:path";
import fs from "node:fs";
import { config } from "./config.js";
import { api } from "./routes.js";
import { startScheduler } from "./push.js";
import { demarrerInvitationsAuto } from "./invitations.js";
import { initialiserCompteAdmin } from "./auth.js";

await initialiserCompteAdmin();

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

// En-têtes de sécurité de base
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "DENY");
  // Le navigateur n'utilise que le HTTPS pendant 180 jours (ignoré en HTTP, donc sans effet en local)
  res.setHeader("Strict-Transport-Security", "max-age=15552000");
  // Portail interne : aucune page ne doit apparaître dans Google ni dans les autres moteurs
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  next();
});

app.use("/api", api);

// En production, le serveur sert aussi le front compilé (dossier dist/)
const dist = path.resolve("dist");
if (fs.existsSync(dist)) {
  app.use(
    express.static(dist, {
      setHeaders(res, file) {
        // Le service worker et le manifeste ne doivent jamais rester en cache navigateur
        if (file.endsWith("sw.js") || file.endsWith(".webmanifest")) res.setHeader("Cache-Control", "no-cache");
        else if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      },
    }),
  );
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(config.port, () => {
  console.log(`ZESTO (L'atelier du ferment) sur :${config.port} (données : ${config.provider}${config.lectureSeule ? ", lecture seule" : ""})`);
  startScheduler();
  demarrerInvitationsAuto();
});
