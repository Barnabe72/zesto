// Page ouverte depuis le lien reçu par e-mail : création ou réinitialisation du mot de passe.

import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, KeyRound } from "lucide-react";
import { api } from "../api";
import { useSession } from "../session";
import { Bouton, Erreur } from "../components/ui";
import { ChampMotDePasse, EnTeteMarque } from "./Connexion";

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

export default function MotDePasse() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { rafraichir } = useSession();
  const [mdp, setMdp] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState<string | null>(token ? null : "Lien incomplet : contactez votre administrateur pour en recevoir un nouveau.");
  const [envoi, setEnvoi] = useState(false);
  const valide = reglesMotDePasse(mdp).every((r) => r.ok) && mdp === confirmation;

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (mdp !== confirmation) return setErreur("Les deux mots de passe ne correspondent pas.");
    setEnvoi(true);
    setErreur(null);
    try {
      await api("/auth/mot-de-passe", { json: { token, motDePasse: mdp } });
      await rafraichir();
      window.location.replace("/?mdp=ok");
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <EnTeteMarque sousTitre="Choisissez votre mot de passe" />
        <div className="carte p-6">
          <form onSubmit={envoyer} className="space-y-4">
            <ChampMotDePasse id="nouveau" label="Nouveau mot de passe" valeur={mdp} onChange={setMdp} autoComplete="new-password" />
            <Regles mdp={mdp} />
            <ChampMotDePasse id="confirmation" label="Confirmer le mot de passe" valeur={confirmation} onChange={setConfirmation} autoComplete="new-password" />
            {confirmation && mdp !== confirmation && <p className="text-sm text-brique-600">Les deux mots de passe ne correspondent pas.</p>}
            {erreur && <Erreur texte={erreur} />}
            <Bouton type="submit" className="w-full" disabled={!token || !valide} chargement={envoi} icone={<KeyRound className="h-4 w-4" />}>
              Enregistrer et me connecter
            </Bouton>
            <Link to="/connexion" className="block text-center text-sm text-encre-douce underline-offset-2 hover:underline">
              Retour à la connexion
            </Link>
          </form>
        </div>
      </div>
    </div>
  );
}
