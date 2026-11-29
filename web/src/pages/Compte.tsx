import { useState } from "react";
import { Bell, BellOff, KeyRound, LogOut, Send } from "lucide-react";
import { allerConnexion, api, DEMO } from "../api";
import { aRole, useSession } from "../session";
import { EncartApp } from "../components/AppMobile";
import { Bouton, Carte, EnTete, TitreSection, useToast } from "../components/ui";
import { activerPush, desactiverPush, estInstallee } from "../pwa";
import { ChampMotDePasse } from "./Connexion";
import { Regles, reglesMotDePasse } from "./MotDePasse";

function EnvoiManuel() {
  const toast = useToast();
  const [f, setF] = useState({ title: "", body: "" });
  const [envoi, setEnvoi] = useState(false);
  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    try {
      const r = await api<{ sent: number }>("/push/broadcast", { json: f });
      toast("succes", `Notification envoyée à ${r.sent} appareil${r.sent > 1 ? "s" : ""}`);
      setF({ title: "", body: "" });
    } catch (err) {
      toast("erreur", (err as Error).message);
    } finally {
      setEnvoi(false);
    }
  }
  return (
    <Carte className="p-5">
      <TitreSection icone={<Send className="h-5 w-5" />}>Envoyer une notification à toute l'équipe</TitreSection>
      <form onSubmit={envoyer} className="space-y-3">
        <input className="champ" required maxLength={80} placeholder="Titre" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <textarea className="champ" required maxLength={300} rows={3} placeholder="Message" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        <Bouton type="submit" chargement={envoi}>Envoyer</Bouton>
      </form>
    </Carte>
  );
}

function ChangerMotDePasse() {
  const toast = useToast();
  const [ouvert, setOuvert] = useState(false);
  const [f, setF] = useState({ actuel: "", nouveau: "", confirmation: "" });
  const [envoi, setEnvoi] = useState(false);
  const valide = f.actuel && reglesMotDePasse(f.nouveau).every((r) => r.ok) && f.nouveau === f.confirmation;

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    try {
      await api("/auth/changer-mot-de-passe", { json: { actuel: f.actuel, nouveau: f.nouveau } });
      toast("succes", "Mot de passe modifié. Vos autres appareils sont déconnectés.");
      setF({ actuel: "", nouveau: "", confirmation: "" });
      setOuvert(false);
    } catch (err) {
      toast("erreur", (err as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Carte className="p-5">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex-1">
          <div className="font-semibold">Mot de passe</div>
          <p className="text-sm text-encre-douce">Modifier le mot de passe de connexion à ZESTO.</p>
        </div>
        {!ouvert && (
          <Bouton variant="secondaire" icone={<KeyRound className="h-4 w-4" />} onClick={() => setOuvert(true)} disabled={DEMO}>
            Modifier
          </Bouton>
        )}
      </div>
      {ouvert && (
        <form onSubmit={envoyer} className="mt-4 space-y-4 border-t border-creme-200 pt-4">
          <ChampMotDePasse id="actuel" label="Mot de passe actuel" valeur={f.actuel} onChange={(v) => setF({ ...f, actuel: v })} autoComplete="current-password" />
          <ChampMotDePasse id="nouveau-compte" label="Nouveau mot de passe" valeur={f.nouveau} onChange={(v) => setF({ ...f, nouveau: v })} autoComplete="new-password" />
          <Regles mdp={f.nouveau} />
          <ChampMotDePasse id="confirmation-compte" label="Confirmer le nouveau mot de passe" valeur={f.confirmation} onChange={(v) => setF({ ...f, confirmation: v })} autoComplete="new-password" />
          {f.confirmation && f.nouveau !== f.confirmation && <p className="text-sm text-brique-600">Les deux mots de passe ne correspondent pas.</p>}
          <div className="flex gap-2">
            <Bouton type="submit" chargement={envoi} disabled={!valide}>Enregistrer</Bouton>
            <Bouton type="button" variant="fantome" onClick={() => setOuvert(false)}>Annuler</Bouton>
          </div>
        </form>
      )}
    </Carte>
  );
}

export default function Compte() {
  const { me, rafraichir } = useSession();
  const toast = useToast();
  const [envoi, setEnvoi] = useState(false);

  async function basculer() {
    setEnvoi(true);
    try {
      if (me?.push) {
        await desactiverPush();
        toast("succes", "Notifications désactivées sur cet appareil");
      } else {
        const r = await activerPush();
        if (r === "ok") toast("succes", "Notifications activées");
        else if (r === "ios-non-installee") toast("erreur", "Sur iPhone, installez d'abord l'app sur l'écran d'accueil");
        else if (r === "refuse") toast("erreur", "Autorisez les notifications dans les réglages du navigateur");
        else toast("erreur", "Ce navigateur ne gère pas les notifications");
      }
      await rafraichir();
    } catch (e) {
      toast("erreur", (e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  async function deconnexion() {
    await api("/auth/logout", { json: {} });
    allerConnexion();
  }

  return (
    <>
      <EnTete titre="Mon compte" sousTitre={me?.email} />
      <div className="space-y-4">
        {!DEMO && !estInstallee() && <EncartApp toujours />}
        <Carte className="flex flex-wrap items-center gap-4 p-5">
          <div className="flex-1">
            <div className="font-semibold">Notifications</div>
            <p className="text-sm text-encre-douce">Rappels de pointage, réponses aux demandes de congés, nouvelles communications.</p>
          </div>
          <Bouton disabled={DEMO} variant={me?.push ? "secondaire" : "primaire"} chargement={envoi} icone={me?.push ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />} onClick={basculer}>
            {me?.push ? "Désactiver" : "Activer"}
          </Bouton>
        </Carte>
        {!aRole(me, "tablette1", "tablette2") && <ChangerMotDePasse />}
        {aRole(me, "direction") && <EnvoiManuel />}
        <Bouton variant="secondaire" icone={<LogOut className="h-4 w-4" />} onClick={deconnexion}>Se déconnecter</Bouton>
      </div>
    </>
  );
}
