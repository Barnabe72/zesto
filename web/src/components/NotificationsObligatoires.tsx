// Notifications obligatoires : dans l'application installée, un(e) salarié(e) ne peut pas utiliser ZESTO tant
// que les notifications ne sont pas autorisées sur cet appareil (rappels de pointage, réponses aux congés…).
// - Permission pas encore demandée : écran avec le bouton « Activer les notifications » (le navigateur exige un clic).
// - Permission refusée : marche à suivre pour la réactiver dans les réglages, puis « J'ai activé, réessayer ».
// - Permission accordée : l'abonnement est (ré)enregistré sans rien afficher.
// Ne concerne pas les tablettes ni le compte admin, ni les appareils qui ne gèrent pas les notifications.

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { BellRing, BellOff, RefreshCw } from "lucide-react";
import { api, fichier } from "../api";
import { activerPush, estIOS, pushSupporte } from "../pwa";
import { useSession } from "../session";
import { PWA_OBLIGATOIRE } from "./InstallerApp";
import { Bouton, Chargement } from "./ui";

/** Actif là où l'application installée est obligatoire ; VITE_NOTIFS_OBLIGATOIRES=0 pour couper, =1 pour tester en local. */
export const NOTIFS_OBLIGATOIRES =
  import.meta.env.VITE_NOTIFS_OBLIGATOIRES === "1" ||
  (PWA_OBLIGATOIRE && import.meta.env.VITE_NOTIFS_OBLIGATOIRES !== "0");

type Etat = "verification" | "ok" | "demander" | "refuse";

const estAndroid = () => /android/i.test(navigator.userAgent);

/** Abandonne une promesse trop longue (service worker pas encore prêt…) au lieu de bloquer l'écran. */
const avecDelai = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("délai dépassé")), ms))]);

/** Vrai si cet appareil a déjà son abonnement aux notifications. */
async function abonneSurCetAppareil() {
  const reg = await avecDelai(navigator.serviceWorker.ready, 4000);
  return !!(await reg.pushManager.getSubscription());
}

export function NotificationsObligatoires({
  children,
}: {
  children: ReactNode;
}) {
  const { me, rafraichir } = useSession();
  // Salarié(e) uniquement : les tablettes et le compte admin n'ont pas de fiche personnelle
  const concerne = NOTIFS_OBLIGATOIRES && !!me?.employeeId && pushSupporte();
  const [etat, setEtat] = useState<Etat>(concerne ? "verification" : "ok");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const verifier = useCallback(async () => {
    if (!concerne) return setEtat("ok");
    const permission = Notification.permission;
    if (permission === "denied") return setEtat("refuse");
    if (permission === "default") return setEtat("demander");
    // Déjà autorisé : on s'assure que cet appareil est abonné et que le serveur le sait (sans rien demander)
    try {
      if (!me?.push || !(await abonneSurCetAppareil())) {
        await avecDelai(activerPush(), 8000);
        await rafraichir();
      }
    } catch {
      // Le serveur réessaiera à la prochaine ouverture : on ne bloque pas un appareil déjà autorisé
    }
    setEtat("ok");
  }, [concerne, me?.push, rafraichir]);

  useEffect(() => {
    void verifier();
  }, [verifier]);

  async function activer() {
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await avecDelai(activerPush(), 20000);
      if (r === "ok") {
        await api("/push/test", { json: {} }).catch(() => undefined);
        await rafraichir();
        setEtat("ok");
      } else if (r === "refuse")
        setEtat(Notification.permission === "denied" ? "refuse" : "demander");
      else setEtat("ok"); // appareil sans notifications : on ne peut pas l'imposer
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  if (etat === "ok") return <>{children}</>;
  if (etat === "verification")
    return <Chargement texte="Ouverture du portail…" />;

  const ios = estIOS();
  const android = estAndroid();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-creme px-4 py-10">
      <img
        src={fichier("brand/logo-512.png")}
        alt="L'Atelier du Ferment"
        className="h-24 w-24"
      />
      <h1 className="mt-4 text-[28px] font-bold tracking-wide">ZESTO</h1>

      <div className="carte mt-8 w-full max-w-md p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-accent-50 text-accent-700">
            {etat === "refuse" ? (
              <BellOff size={22} aria-hidden />
            ) : (
              <BellRing size={22} aria-hidden />
            )}
          </span>
          <h2 className="m-0 text-lg font-semibold">
            {etat === "refuse"
              ? "Notifications bloquées"
              : "Activez les notifications"}
          </h2>
        </div>

        {etat === "demander" ? (
          <>
            <p className="mt-4 text-sm text-encre-moyen">
              ZESTO vous prévient pour les rappels de pointage, les réponses à
              vos demandes de congés et les informations de l'entreprise. Les
              notifications sont nécessaires pour utiliser l'application.
            </p>
            <p className="mt-2 text-sm text-encre-douce">
              Touchez le bouton, puis choisissez « Autoriser ».
            </p>
            <Bouton
              className="mt-5 w-full"
              chargement={envoi}
              icone={<BellRing className="h-4 w-4" />}
              onClick={activer}
            >
              Activer les notifications
            </Bouton>
          </>
        ) : (
          <>
            <p className="mt-4 text-sm text-encre-moyen">
              Les notifications de ZESTO ont été refusées sur cet appareil.
              Elles sont nécessaires pour utiliser l'application : réactivez-les
              dans les réglages.
            </p>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-encre-moyen">
              {ios ? (
                <>
                  <li>
                    Ouvrez l'app <b>Réglages</b> de l'iPhone ou de l'iPad.
                  </li>
                  <li>
                    Touchez <b>Notifications</b>, puis <b>ZESTO</b>.
                  </li>
                  <li>
                    Activez <b>Autoriser les notifications</b>, puis revenez
                    dans ZESTO.
                  </li>
                </>
              ) : android ? (
                <>
                  <li>
                    Restez appuyé sur l'icône <b>ZESTO</b>, puis touchez{" "}
                    <b>Infos sur l'appli</b> (ⓘ).
                  </li>
                  <li>
                    Touchez <b>Notifications</b> et activez-les.
                  </li>
                  <li>Revenez dans ZESTO.</li>
                </>
              ) : (
                <>
                  <li>
                    Dans la fenêtre ZESTO, ouvrez le menu <b>⋮</b> puis{" "}
                    <b>Infos sur l'application</b> (ou cliquez sur l'icône à
                    gauche de l'adresse).
                  </li>
                  <li>
                    Passez <b>Notifications</b> sur <b>Autoriser</b>.
                  </li>
                  <li>Revenez dans ZESTO.</li>
                </>
              )}
            </ol>
            <Bouton
              className="mt-5 w-full"
              variant="secondaire"
              icone={<RefreshCw className="h-4 w-4" />}
              onClick={() => location.reload()}
            >
              J'ai activé, réessayer
            </Bouton>
          </>
        )}
        {erreur && <p className="mt-3 text-sm text-brique-600">{erreur}</p>}
      </div>
    </div>
  );
}
