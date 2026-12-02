// Installation de l'app (PWA) et abonnement aux notifications push.

import { useEffect, useState } from "react";
import { api } from "./api";

export function enregistrerServiceWorker() {
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch((e) => console.warn("Service worker :", e));
    });
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let evenementInstallation: BeforeInstallPromptEvent | null = null;
const abonnes = new Set<() => void>();
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  evenementInstallation = e as BeforeInstallPromptEvent;
  abonnes.forEach((f) => f());
});
window.addEventListener("appinstalled", () => {
  evenementInstallation = null;
  abonnes.forEach((f) => f());
});

export const estIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const estInstallee = () =>
  ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"].some((m) => window.matchMedia(`(display-mode: ${m})`).matches) ||
  (navigator as unknown as { standalone?: boolean }).standalone === true;

/**
 * Suit le passage navigateur → application installée sans rechargement : avec « Ouvrir dans l'appli », Chrome déplace
 * l'onglet déjà affiché dans la fenêtre de l'app, la page n'est pas rechargée et seul le mode d'affichage change.
 */
export function useModeAffichage() {
  const [installee, setInstallee] = useState(estInstallee);
  useEffect(() => {
    const requetes = ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"].map((m) => window.matchMedia(`(display-mode: ${m})`));
    const f = () => setInstallee(estInstallee());
    requetes.forEach((q) => q.addEventListener("change", f));
    return () => requetes.forEach((q) => q.removeEventListener("change", f));
  }, []);
  return installee;
}

/** État d'installation : « possible » (bouton natif), « ios » (guide manuel), « installee » ou « indisponible ». */
export function useInstallation() {
  const calc = () =>
    estInstallee() ? "installee" : evenementInstallation ? "possible" : estIOS() ? "ios" : "indisponible";
  const [etat, setEtat] = useState<"possible" | "ios" | "installee" | "indisponible">(calc);
  useEffect(() => {
    const f = () => setEtat(calc());
    abonnes.add(f);
    return () => void abonnes.delete(f);
  }, []);
  const installer = async () => {
    if (!evenementInstallation) return false;
    await evenementInstallation.prompt();
    const { outcome } = await evenementInstallation.userChoice;
    evenementInstallation = null;
    setEtat(calc());
    return outcome === "accepted";
  };
  return { etat, installer };
}

// --- Push ---
export const pushSupporte = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function cleVersUint8(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export async function activerPush(): Promise<"ok" | "refuse" | "non-supporte" | "ios-non-installee"> {
  if (!pushSupporte()) return estIOS() && !estInstallee() ? "ios-non-installee" : "non-supporte";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "refuse";
  const reg = await navigator.serviceWorker.ready;
  const { key } = await api<{ key: string }>("/push/public-key");
  const existante = await reg.pushManager.getSubscription();
  const sub =
    existante ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleVersUint8(key) }));
  await api("/push/subscribe", { json: { subscription: sub.toJSON() } });
  return "ok";
}

export async function desactiverPush() {
  if (!pushSupporte()) return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await api("/push/unsubscribe", { json: { endpoint: sub.endpoint } });
    await sub.unsubscribe();
  }
}
