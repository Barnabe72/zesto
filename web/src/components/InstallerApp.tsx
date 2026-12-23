// ZESTO ne s'utilise qu'en application installée (PWA).
// Dans un navigateur, on affiche cet écran à la place du portail : bouton d'installation quand le navigateur
// le permet, sinon la marche à suivre (iPhone / iPad, Android, ordinateur).
// Seule exception : la page « Choisir mon mot de passe », ouverte depuis le lien reçu par e-mail.

import { useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, Download, MonitorDown, MoreVertical, PlusSquare, Share, Smartphone } from "lucide-react";
import { DEMO, fichier } from "../api";
import { estInstallee, estIOS, useInstallation } from "../pwa";
import { BandeauBienvenue, EtapesBienvenue } from "./Bienvenue";
import { Bouton } from "./ui";
import { emailMemorise } from "../pages/Connexion";

/** Règle active : version en ligne (pas en développement ni dans la démo), sauf VITE_PWA_OBLIGATOIRE=0. */
export const PWA_OBLIGATOIRE = import.meta.env.PROD && !DEMO && import.meta.env.VITE_PWA_OBLIGATOIRE !== "0";

/** Vrai si l'écran d'installation doit remplacer le portail. */
export function doitInstaller(chemin: string) {
  return PWA_OBLIGATOIRE && !estInstallee() && !chemin.startsWith("/mot-de-passe");
}

const estAndroid = () => /android/i.test(navigator.userAgent);
const estFirefox = () => /firefox|fxios/i.test(navigator.userAgent);
/** Navigateur intégré d'une autre app (Gmail, Outlook, Facebook, Instagram, WhatsApp…) : il ne sait pas installer. */
const estNavigateurIntegre = () => {
  const ua = navigator.userAgent;
  if (/FBAN|FBAV|Instagram|Line\/|LinkedInApp|Snapchat|GSA\/|Outlook|WhatsApp/i.test(ua)) return true;
  // iPhone : seul Safari (et Chrome/Edge récents) installent ; une vue web d'app n'a pas « Safari » dans son identifiant
  if (estIOS() && !/Safari\//.test(ua)) return true;
  // Android : vue web intégrée (« ; wv) »)
  return /Android/i.test(ua) && /; wv\)/.test(ua);
};

function Etape({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-accent-50 text-xs font-bold text-accent-700">{n}</span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}

export function InstallerApp() {
  const { etat, installer } = useInstallation();
  const [installee, setInstallee] = useState(false);
  // Marche à suivre affichée au clic sur le bouton quand le navigateur ne propose pas l'installation directe
  const [guide, setGuide] = useState(false);
  const mdpOk = new URLSearchParams(location.search).get("mdp") === "ok";
  const bienvenue = new URLSearchParams(location.search).get("bienvenue") === "1";

  useEffect(() => {
    const f = () => setInstallee(true);
    window.addEventListener("appinstalled", f);
    return () => window.removeEventListener("appinstalled", f);
  }, []);

  const ios = estIOS();
  const android = estAndroid();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-creme px-4 py-10">
      {!bienvenue && (
        <>
          <img src={fichier("brand/logo-512.png")} alt="L'Atelier du Ferment" className="h-28 w-28" />
          <h1 className="mt-4 text-[32px] font-bold tracking-wide">ZESTO</h1>
          <p className="mb-8 mt-1 text-center text-encre-douce">Portail salarié(e)s de L'atelier du ferment</p>
        </>
      )}

      <div className="carte w-full max-w-md">
        {bienvenue && (
          <>
            <BandeauBienvenue
              titre={installee ? "Bienvenue à bord\u00a0!" : "Plus qu'une étape\u00a0!"}
              sousTitre={installee ? "Tout est prêt, on se retrouve dans l'application." : "Installez ZESTO pour l'avoir toujours sous la main."}
            />
            <EtapesBienvenue actuelle={installee ? 3 : 2} />
          </>
        )}
        <div className="p-6">
          {mdpOk && (
            <div className="mb-5 flex items-start gap-2 rounded-xl bg-vert-50 px-4 py-3 text-sm text-vert-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
              <span>
                Mot de passe enregistré. {installee ? "Ouvrez l'application et" : "Installez l'application, puis"} connectez-vous avec
                {emailMemorise() ? (
                  <>
                    {" "}
                    <b>{emailMemorise()}</b> et ce mot de passe.
                  </>
                ) : (
                  " votre adresse e-mail et ce mot de passe."
                )}
              </span>
            </div>
          )}

          {installee ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <CheckCircle2 className="h-10 w-10 text-vert-700" aria-hidden />
              <h2 className="m-0 text-lg font-bold">ZESTO est installée</h2>
              <p className="m-0 text-sm text-encre-douce">
                Ouvrez-la depuis l'icône ZESTO sur votre écran d'accueil {android || ios ? "" : "ou votre bureau"}. Vous pouvez fermer cette page.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-accent-50 text-accent-600">
                  {android || ios ? <Smartphone size={22} aria-hidden /> : <MonitorDown size={22} aria-hidden />}
                </span>
                <h2 className="m-0 text-lg font-bold">Téléchargez l'application</h2>
              </div>
              <p className="mb-5 mt-3 text-sm leading-relaxed text-encre-moyen">
                ZESTO s'utilise uniquement depuis l'application installée sur votre téléphone, votre tablette ou votre ordinateur. Elle s'ouvre
                comme une vraie app et reçoit les rappels de pointage et les réponses à vos demandes de congés.
              </p>

              {estNavigateurIntegre() && (
                <div className="mb-4 rounded-xl bg-soleil-50 px-4 py-3 text-sm text-soleil-600">
                  Cette page est ouverte dans une autre application (Gmail, Outlook…), qui ne permet pas d'installer ZESTO. Ouvrez-la dans{" "}
                  <b>{ios ? "Safari" : "Chrome"}</b> : menu <b>⋯</b> ou <b>⋮</b>, puis <b>« Ouvrir dans {ios ? "Safari" : "Chrome"} »</b> (ou
                  « Ouvrir dans le navigateur »).
                </div>
              )}

              {/* Bouton toujours présent (téléphone et ordinateur) : installation directe si le navigateur la propose,
                  sinon il affiche la marche à suivre adaptée à l'appareil. */}
              <Bouton
                taille="lg"
                className="w-full"
                icone={<Download size={18} />}
                onClick={async () => {
                  if (etat === "possible") setInstallee(await installer());
                  else setGuide(true);
                }}
              >
                Télécharger l'application
              </Bouton>

              {guide && etat !== "possible" && (
                <p className="mb-3 mt-5 text-sm font-semibold text-nuit">
                  {ios ? "Sur iPhone et iPad, l'installation se fait depuis Safari :" : "Votre navigateur ne propose pas l'installation directe, voici comment faire :"}
                </p>
              )}

              {guide && etat !== "possible" && ios && (
                <ol className="m-0 flex list-none flex-col gap-3 rounded-xl bg-creme p-4 text-sm">
                  <Etape n={1}>
                    Touchez <Share className="inline h-4 w-4 align-text-bottom" aria-label="Partager" /> <b>Partager</b>, en bas de Safari (ou en haut sur iPad).
                  </Etape>
                  <Etape n={2}>
                    Choisissez <PlusSquare className="inline h-4 w-4 align-text-bottom" aria-hidden /> <b>Sur l'écran d'accueil</b>, puis <b>Ajouter</b>.
                  </Etape>
                  <Etape n={3}>Ouvrez ZESTO depuis la nouvelle icône sur votre écran d'accueil.</Etape>
                </ol>
              )}

              {guide && etat !== "possible" && !ios && android && (
                <ol className="m-0 flex list-none flex-col gap-3 rounded-xl bg-creme p-4 text-sm">
                  <Etape n={1}>
                    Ouvrez cette page dans <b>Chrome</b>, puis touchez le menu <MoreVertical className="inline h-4 w-4 align-text-bottom" aria-label="menu" /> en haut à droite.
                  </Etape>
                  <Etape n={2}>
                    Choisissez <b>Installer l'application</b> (ou <b>Ajouter à l'écran d'accueil</b>).
                  </Etape>
                  <Etape n={3}>Ouvrez ZESTO depuis la nouvelle icône.</Etape>
                </ol>
              )}

              {guide && etat !== "possible" && !ios && !android && (
                <ol className="m-0 flex list-none flex-col gap-3 rounded-xl bg-creme p-4 text-sm">
                  {estFirefox() && (
                    <li className="rounded-lg bg-soleil-50 px-3 py-2 text-soleil-600">
                      Firefox n'installe pas les applications : ouvrez cette adresse dans <b>Chrome</b> ou <b>Edge</b>.
                    </li>
                  )}
                  <Etape n={1}>
                    Dans <b>Chrome</b> ou <b>Edge</b>, cliquez sur l'icône <MonitorDown className="inline h-4 w-4 align-text-bottom" aria-hidden /> à droite de la barre
                    d'adresse, ou ouvrez le menu <MoreVertical className="inline h-4 w-4 align-text-bottom" aria-label="menu" />.
                  </Etape>
                  <Etape n={2}>
                    Choisissez <b>Installer ZESTO</b> (dans Edge : <b>Applications → Installer ce site en tant qu'application</b>).
                  </Etape>
                  <Etape n={3}>ZESTO s'ouvre dans sa propre fenêtre, avec une icône sur le bureau.</Etape>
                </ol>
              )}

              <p className="mb-0 mt-5 text-center text-xs text-encre-douce">Déjà installée ? Ouvrez ZESTO depuis son icône.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
