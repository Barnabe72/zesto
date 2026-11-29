import { useState } from "react";
import { Eye, EyeOff, KeyRound, LogIn, MailCheck } from "lucide-react";
import { api, DEMO, fichier } from "../api";
import { useSession } from "../session";
import { Bouton, Erreur } from "../components/ui";

/** Démo (lien Claude) : choix d'un profil de test, sans mot de passe. */
function ChoixDemo() {
  const { rafraichir } = useSession();
  const [comptes, setComptes] = useState<{ email: string; libelle: string; detail: string }[]>([]);
  useState(() => {
    void import("../demo/backend").then((m) => setComptes(m.COMPTES_DEMO));
  });
  return (
    <div className="space-y-2">
      <p className="mb-3 text-sm text-encre-douce">Démo avec des données fictives. Choisissez un profil :</p>
      {comptes.map((c) => (
        <button
          key={c.email}
          onClick={async () => {
            const m = await import("../demo/backend");
            await m.connexionDemo(c.email);
            await rafraichir();
          }}
          className="flex w-full items-center justify-between rounded-xl border border-creme-300 bg-creme-50 px-4 py-3 text-left hover:border-accent-500/50 hover:bg-white"
        >
          <span>
            <span className="block font-medium">{c.libelle}</span>
            <span className="block text-xs text-encre-douce">{c.detail}</span>
          </span>
          <span className="text-accent-600">→</span>
        </button>
      ))}
    </div>
  );
}

/** Champ mot de passe avec bouton afficher / masquer. */
export function ChampMotDePasse({
  id,
  label,
  valeur,
  onChange,
  autoComplete,
}: {
  id: string;
  label: string;
  valeur: string;
  onChange: (v: string) => void;
  autoComplete: "current-password" | "new-password";
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="etiquette-champ">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          required
          autoComplete={autoComplete}
          className="champ pr-11"
          value={valeur}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-encre-pale hover:text-encre"
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function FormulaireConnexion({ onOublie }: { onOublie: (email: string) => void }) {
  const { rafraichir } = useSession();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    try {
      await api("/auth/login", { json: { email, motDePasse } });
      await rafraichir();
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <form onSubmit={envoyer} className="space-y-4">
      <div>
        <label htmlFor="email" className="etiquette-champ">
          Adresse e-mail
        </label>
        <input
          id="email"
          type="text"
          required
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="username"
          inputMode="email"
          className="champ"
          placeholder="prenom@latelierduferment.fr"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <ChampMotDePasse id="mdp" label="Mot de passe" valeur={motDePasse} onChange={setMotDePasse} autoComplete="current-password" />
      {erreur && <Erreur texte={erreur} />}
      <Bouton type="submit" className="w-full" chargement={envoi} icone={<LogIn className="h-4 w-4" />}>
        Se connecter
      </Bouton>
      <button type="button" onClick={() => onOublie(email)} className="block w-full text-center text-sm text-accent-700 underline-offset-2 hover:underline">
        Première connexion ou mot de passe oublié ?
      </button>
    </form>
  );
}

function DemandeLien({ emailInitial, onRetour }: { emailInitial: string; onRetour: () => void }) {
  const [email, setEmail] = useState(emailInitial);
  const [envoye, setEnvoye] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await api<{ ok: boolean; devLink?: string }>("/auth/lien-mot-de-passe", { json: { email } });
      setDevLink(r.devLink ?? null);
      setEnvoye(true);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  if (envoye)
    return (
      <div className="text-center">
        <MailCheck className="mx-auto h-10 w-10 text-accent-600" aria-hidden />
        <h2 className="mt-3 text-xl font-semibold">Vérifiez vos e-mails</h2>
        <p className="mt-2 text-sm text-encre-douce">
          Si <strong>{email}</strong> a accès à ZESTO, un lien pour choisir votre mot de passe vient d'y être envoyé. Il est valable 30 minutes.
        </p>
        {devLink && (
          <a href={devLink} className="mt-4 block rounded-xl bg-creme-100 px-3 py-2 text-sm font-medium text-accent-700 underline">
            Mode test : ouvrir le lien
          </a>
        )}
        <button onClick={onRetour} className="mt-5 text-sm text-encre-douce underline">
          Retour à la connexion
        </button>
      </div>
    );

  return (
    <form onSubmit={envoyer} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Choisir mon mot de passe</h2>
        <p className="mt-1 text-sm text-encre-douce">
          Première connexion ou mot de passe oublié : saisissez votre adresse, vous recevrez un lien pour définir votre mot de passe.
        </p>
      </div>
      <div>
        <label htmlFor="email-lien" className="etiquette-champ">
          Adresse e-mail
        </label>
        <input id="email-lien" type="email" required autoComplete="username" inputMode="email" className="champ" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {erreur && <Erreur texte={erreur} />}
      <Bouton type="submit" className="w-full" chargement={envoi} icone={<KeyRound className="h-4 w-4" />}>
        Recevoir le lien
      </Bouton>
      <button type="button" onClick={onRetour} className="block w-full text-center text-sm text-encre-douce underline-offset-2 hover:underline">
        Retour à la connexion
      </button>
    </form>
  );
}

export function EnTeteMarque({ sousTitre = "Portail salarié(e)s de L'atelier du ferment" }: { sousTitre?: string }) {
  return (
    <div className="mb-8 flex flex-col items-center text-center">
      <img src={fichier("brand/logo-512.png")} alt="" className="h-28 w-28" />
      <h1 className="mt-4 text-[34px] font-semibold tracking-wide">ZESTO</h1>
      <p className="mt-1 text-encre-douce">{sousTitre}</p>
    </div>
  );
}

export default function Connexion() {
  const [mode, setMode] = useState<"connexion" | "lien">("connexion");
  const [emailLien, setEmailLien] = useState("");
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <EnTeteMarque />
        <div className="carte p-6">
          {DEMO ? (
            <ChoixDemo />
          ) : mode === "connexion" ? (
            <FormulaireConnexion
              onOublie={(email) => {
                setEmailLien(email);
                setMode("lien");
              }}
            />
          ) : (
            <DemandeLien emailInitial={emailLien} onRetour={() => setMode("connexion")} />
          )}
        </div>
      </div>
    </div>
  );
}
