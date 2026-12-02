// Encart « Installer l'app » + « Activer les notifications », affiché tant que ce n'est pas fait.

import { useState } from "react";
import { Bell, Download, Share, X } from "lucide-react";
import { Bouton, useToast } from "./ui";
import { activerPush, estInstallee, pushSupporte, useInstallation } from "../pwa";
import { useSession } from "../session";
import { api, DEMO } from "../api";
import { NOTIFS_OBLIGATOIRES } from "./NotificationsObligatoires";

const CLE_MASQUE = "portail-encart-app-masque";

export function EncartApp({ toujours = false }: { toujours?: boolean }) {
  const { me, rafraichir } = useSession();
  const toast = useToast();
  const { etat, installer } = useInstallation();
  const [guideIOS, setGuideIOS] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [masque, setMasque] = useState(() => {
    try {
      return !toujours && localStorage.getItem(CLE_MASQUE) === "1";
    } catch {
      return false;
    }
  });

  const peutInstaller = etat === "possible" || etat === "ios";
  // Les notifications sont imposées par un écran dédié dans l'app installée : l'encart ne les propose plus
  const peutNotifier = !NOTIFS_OBLIGATOIRES && !me?.push && (pushSupporte() || (etat === "ios" && !estInstallee()));
  if (DEMO || masque || (!peutInstaller && !peutNotifier)) return null;

  async function notifications() {
    setEnvoi(true);
    try {
      const r = await activerPush();
      if (r === "ok") {
        await api("/push/test", { json: {} });
        await rafraichir();
        toast("succes", "Notifications activées");
      } else if (r === "refuse") toast("erreur", "Notifications refusées dans le navigateur");
      else if (r === "ios-non-installee") setGuideIOS(true);
      else toast("erreur", "Ce navigateur ne gère pas les notifications");
    } catch (e) {
      toast("erreur", (e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="carte relative mb-6 overflow-hidden p-5">
      {!toujours && (
        <button
          className="absolute right-3 top-3 rounded-lg p-1.5 text-encre-pale hover:bg-creme-100"
          aria-label="Masquer"
          onClick={() => {
            try {
              localStorage.setItem(CLE_MASQUE, "1");
            } catch {
              /* stockage indisponible */
            }
            setMasque(true);
          }}
        >
          <X className="h-4 w-4" />
        </button>
      )}
      <h2 className="pr-8 text-lg font-semibold">Le portail dans votre poche</h2>
      <p className="mt-1 text-sm text-encre-douce">
        Installez l'app sur votre téléphone et recevez les rappels de pointage et la réponse à vos demandes de congés.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {peutInstaller && (
          <Bouton
            icone={<Download className="h-4 w-4" />}
            onClick={async () => (etat === "ios" ? setGuideIOS(true) : await installer())}
          >
            Installer l'app
          </Bouton>
        )}
        {peutNotifier && (
          <Bouton variant="secondaire" icone={<Bell className="h-4 w-4" />} chargement={envoi} onClick={notifications}>
            Activer les notifications
          </Bouton>
        )}
      </div>
      {guideIOS && (
        <ol className="mt-4 space-y-1.5 rounded-xl bg-creme-100 p-4 text-sm">
          <li>
            1. Touchez <Share className="inline h-4 w-4 align-text-bottom" aria-label="Partager" /> en bas de Safari.
          </li>
          <li>2. Choisissez « Sur l'écran d'accueil ».</li>
          <li>3. Ouvrez l'app depuis l'icône, puis activez les notifications.</li>
        </ol>
      )}
    </div>
  );
}
