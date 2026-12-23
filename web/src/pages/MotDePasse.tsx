// Page ouverte depuis le lien reçu par e-mail : création ou réinitialisation du mot de passe.
// Le lien est vérifié dès l'ouverture (expiré, déjà utilisé, compte inactif) pour ne pas faire saisir un mot de passe pour rien.

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Check, KeyRound, LogIn } from "lucide-react";
import { api } from "../api";
import { useSession } from "../session";
import { BandeauBienvenue, EtapesBienvenue } from "../components/Bienvenue";
import { Bouton, Chargement, Erreur } from "../components/ui";
import { ChampMotDePasse, EnTeteMarque, memoriserEmail } from "./Connexion";

export function reglesMotDePasse(mdp: string) {
  return [
    { ok: mdp.length >= 8, texte: "8 caractères minimum" },
    { ok: /[A-Za-zÀ-ÿ]/.test(mdp), texte: "au moins une lettre" },
    { ok: /\d/.test(mdp), texte: "au moins un chiffre" },
  ];
}

export function Regles({ mdp }: { mdp: string }) {
  return (
    <ul className="space-y-1 text-sm">
      {reglesMotDePasse(mdp).map((r) => (
        <li key={r.texte} className={`flex items-center gap-2 ${r.ok ? "text-accent-700" : "text-encre-pale"}`}>
          <Check className={`h-4 w-4 ${r.ok ? "" : "opacity-30"}`} aria-hidden /> {r.texte}
        </li>
      ))}
    </ul>
  );
}

type Lien = { etat: "verification" } | { etat: "ok"; email: string; prenom: string | null; nouveau: boolean } | { etat: "erreur"; message: string; dejaChoisi: boolean };

export default function MotDePasse() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { rafraichir } = useSession();
  const naviguer = useNavigate();
  const [lien, setLien] = useState<Lien>(
    token ? { etat: "verification" } : { etat: "erreur", message: "Lien incomplet : contactez votre administrateur pour en recevoir un nouveau.", dejaChoisi: false },
  );
  const [mdp, setMdp] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const valide = reglesMotDePasse(mdp).every((r) => r.ok) && mdp === confirmation;

  useEffect(() => {
    if (!token) return;
    api<{ email: string; prenom: string | null; nouveau: boolean }>("/auth/lien/verifier", { json: { token } })
      .then((r) => setLien({ etat: "ok", ...r }))
      .catch((e) => setLien({ etat: "erreur", message: (e as Error).message, dejaChoisi: (e as { status?: number }).status === 409 }));
  }, [token]);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (mdp !== confirmation) return setErreur("Les deux mots de passe ne correspondent pas.");
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await api<{ ok: boolean; email: string }>("/auth/mot-de-passe", { json: { token, motDePasse: mdp } });
      memoriserEmail(r.email);
      await rafraichir();
      window.location.replace(lien.etat === "ok" && lien.nouveau ? "/?mdp=ok&bienvenue=1" : "/?mdp=ok");
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  if (lien.etat === "verification") return <Chargement texte="Vérification du lien…" />;

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        {lien.etat === "erreur" && <EnTeteMarque sousTitre="Lien de connexion" />}
        <div className="carte">
          {lien.etat === "ok" && (
            <>
              <BandeauBienvenue
                titre={lien.nouveau ? `Bienvenue sur ZESTO${lien.prenom ? `, ${lien.prenom}` : ""}\u00a0!` : `Ravi de vous revoir${lien.prenom ? `, ${lien.prenom}` : ""}\u00a0!`}
                sousTitre={lien.nouveau ? "L'application de L'atelier du ferment : votre quotidien au travail, dans votre poche." : "Choisissez votre nouveau mot de passe ZESTO."}
                atouts={lien.nouveau}
              />
              {lien.nouveau && <EtapesBienvenue actuelle={1} />}
            </>
          )}
          <div className="p-6">
            {lien.etat === "erreur" ? (
              <div className="space-y-4">
                <Erreur texte={lien.message} />
                <Bouton
                  className="w-full"
                  variant={lien.dejaChoisi ? "primaire" : "secondaire"}
                  icone={<LogIn className="h-4 w-4" />}
                  onClick={() => naviguer("/", { replace: true })}
                >
                  Aller à la connexion
                </Bouton>
              </div>
            ) : (
              <form onSubmit={envoyer} className="space-y-4">
                <p className="m-0 text-sm text-encre-moyen">
                  {lien.nouveau ? "Pour commencer, choisissez votre mot de passe." : "Vos autres appareils seront déconnectés."} Vous vous connecterez ensuite avec :
                </p>
                <div>
                  <label htmlFor="identifiant" className="etiquette-champ">
                    Adresse e-mail
                  </label>
                  {/* Identifiant en lecture seule : les gestionnaires de mots de passe l'enregistrent avec le mot de passe */}
                  <input id="identifiant" className="champ bg-creme-100" type="email" autoComplete="username" value={lien.email} readOnly />
                </div>
                <ChampMotDePasse id="nouveau" label="Nouveau mot de passe" valeur={mdp} onChange={setMdp} autoComplete="new-password" />
                <Regles mdp={mdp} />
                <ChampMotDePasse id="confirmation" label="Confirmer le mot de passe" valeur={confirmation} onChange={setConfirmation} autoComplete="new-password" />
                {confirmation && mdp !== confirmation && <p className="text-sm text-brique-600">Les deux mots de passe ne correspondent pas.</p>}
                {erreur && <Erreur texte={erreur} />}
                <Bouton type="submit" className="w-full" disabled={!valide} chargement={envoi} icone={<KeyRound className="h-4 w-4" />}>
                  {lien.nouveau ? "C'est parti !" : "Enregistrer mon mot de passe"}
                </Bouton>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
