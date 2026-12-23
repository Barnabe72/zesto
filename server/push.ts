// Notifications push (Web Push + VAPID), sans service tiers.
// Les abonnements sont stockés dans un fichier JSON (DATA_DIR) ; à migrer vers une table Supabase plus tard.

import * as webpush from "web-push";
type PushSubscription = webpush.PushSubscription;
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import { repo } from "./data/index.js";
import { parisToday } from "./time.js";

const DATA_DIR = process.env.DATA_DIR ?? path.resolve("data");
const SUBS_FILE = path.join(DATA_DIR, "push-subscriptions.json");
const STATE_FILE = path.join(DATA_DIR, "notifications-state.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

// --- Clés VAPID ---
let publicKey = process.env.VAPID_PUBLIC_KEY ?? "";
let privateKey = process.env.VAPID_PRIVATE_KEY ?? "";
if (!publicKey || !privateKey) {
  if (config.isProd) throw new Error("VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY manquants (npx web-push generate-vapid-keys).");
  const keys = webpush.generateVAPIDKeys();
  publicKey = keys.publicKey;
  privateKey = keys.privateKey;
  console.log("[push] Clés VAPID éphémères générées pour le dev.");
}
webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:contact@latelierduferment.fr", publicKey, privateKey);
export const vapidPublicKey = publicKey;

// --- Stockage des abonnements ---
interface StoredSub {
  email: string;
  subscription: PushSubscription;
  createdAt: string;
}
function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}
function writeJson(file: string, data: unknown) {
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}
let subs: StoredSub[] = readJson(SUBS_FILE, []);
const save = () => writeJson(SUBS_FILE, subs);

export function subscribe(email: string, subscription: PushSubscription) {
  subs = subs.filter((s) => s.subscription.endpoint !== subscription.endpoint);
  subs.push({ email: email.toLowerCase(), subscription, createdAt: new Date().toISOString() });
  save();
}
export function unsubscribe(endpoint: string) {
  subs = subs.filter((s) => s.subscription.endpoint !== endpoint);
  save();
}
/** Désabonne tous les appareils d'un compte (accès retiré). */
export function unsubscribeAll(email: string) {
  subs = subs.filter((s) => s.email !== email.trim().toLowerCase());
  save();
}
export function isSubscribed(email: string) {
  return subs.some((s) => s.email === email.toLowerCase());
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

async function deliver(targets: StoredSub[], payload: PushPayload) {
  let sent = 0;
  const dead = new Set<string>();
  await Promise.all(
    targets.map(async (s) => {
      try {
        await webpush.sendNotification(s.subscription, JSON.stringify(payload), { TTL: 6 * 3600 });
        sent++;
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) dead.add(s.subscription.endpoint);
        else console.warn("[push] échec d'envoi :", err?.statusCode ?? err?.message);
      }
    }),
  );
  if (dead.size) {
    subs = subs.filter((s) => !dead.has(s.subscription.endpoint));
    save();
  }
  return sent;
}

export const sendToEmail = (email: string, payload: PushPayload) =>
  deliver(subs.filter((s) => s.email === email.toLowerCase()), payload);
export const sendToAll = (payload: PushPayload) => deliver(subs, payload);

// --- Envois automatiques ---
interface State {
  lastCongeCheck: string;
  lastComCheck: string;
  rappelArrivee: string; // date du dernier rappel envoyé
  rappelSortie: string;
}
const RAPPEL_ARRIVEE = process.env.RAPPEL_ARRIVEE ?? "09:30";
const RAPPEL_SORTIE = process.env.RAPPEL_SORTIE ?? "19:00";

function parisHHMM(now = new Date()) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
}
const frDate = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");

// Vérifications toutes les 10 minutes, de 6 h à 21 h (heure de Paris), et seulement si quelqu'un
// a activé les notifications : chaque vérification coûte des appels à l'API Airtable.
const HEURE_DEBUT = "06:00";
const HEURE_FIN = "21:00";

async function tick() {
  const hhmmNow = parisHHMM();
  if (hhmmNow < HEURE_DEBUT || hhmmNow > HEURE_FIN) return;
  const now = new Date().toISOString();
  const state: State = readJson(STATE_FILE, {
    lastCongeCheck: now,
    lastComCheck: now,
    rappelArrivee: "",
    rappelSortie: "",
  });
  if (subs.length === 0) {
    // Personne à prévenir : on avance juste les repères, sans interroger Airtable
    writeJson(STATE_FILE, { ...state, lastCongeCheck: now, lastComCheck: now });
    return;
  }
  const today = parisToday();
  const hhmm = parisHHMM();

  try {
    for (const c of await repo.listCongeStatusChanges(state.lastCongeCheck)) {
      const ok = c.statut === "Validé";
      await sendToEmail(c.email, {
        title: ok ? "Congés validés ✅" : "Demande de congés refusée",
        body: `Votre demande du ${frDate(c.dateDebut)} au ${frDate(c.dateFin)} est ${ok ? "validée" : "refusée"}.`,
        url: "/conges",
        tag: `conge-${c.id}`,
      });
    }
    state.lastCongeCheck = now;

    for (const com of await repo.listCommunicationsSince(state.lastComCheck)) {
      await sendToAll({ title: "Nouvelle communication", body: com.nom, url: "/communication", tag: `com-${com.id}` });
    }
    state.lastComCheck = now;

    if (hhmm >= RAPPEL_ARRIVEE && state.rappelArrivee !== today) {
      const day = await repo.listPointagesForDay(today);
      for (const p of day.filter((p) => p.etiquette === "Journée de travail" && !p.arrivee && !p.sortie)) {
        for (const email of p.emails) {
          await sendToEmail(email, { title: "Pointage", body: "Votre arrivée n'est pas encore validée aujourd'hui.", url: "/pointage", tag: "rappel-arrivee" });
        }
      }
      state.rappelArrivee = today;
    }
    if (hhmm >= RAPPEL_SORTIE && state.rappelSortie !== today) {
      const day = await repo.listPointagesForDay(today);
      for (const p of day.filter((p) => p.arrivee && !p.sortie)) {
        for (const email of p.emails) {
          await sendToEmail(email, { title: "Pointage", body: "Pensez à valider votre sortie.", url: "/pointage", tag: "rappel-sortie" });
        }
      }
      state.rappelSortie = today;
    }
  } catch (err) {
    console.warn("[push] vérification impossible :", (err as Error).message);
  }
  writeJson(STATE_FILE, state);
}

export function startScheduler() {
  setTimeout(tick, 10_000);
  setInterval(tick, 10 * 60_000);
}
