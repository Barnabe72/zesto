// Page « Comptes » (administrateurs) : qui a accès à ZESTO et gestion des mots de passe.
// Les mots de passe sont stockés par ZESTO (data/credentials.json), jamais dans Airtable.

import { useMemo, useState } from "react";
import { KeyRound, Search, Link2, Mail, Copy, Check, ShieldCheck, Tablet, UserRound, LockKeyhole, UserX, Wand2, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import { Bouton, EnTete, Erreur, Fenetre, useDonnees, useToast } from "../components/ui";
import type { CompteAdmin } from "@shared/types";

type Filtre = "Tous" | "Sans mot de passe" | "Avec mot de passe" | "Tablettes";
const FILTRES: Filtre[] = ["Tous", "Sans mot de passe", "Avec mot de passe", "Tablettes"];

const dateHeure = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso))
    : null;

const ROLES: Record<string, { label: string; fond: string; texte: string }> = {
  backOffice: { label: "Back-office", fond: "#E8EAF3", texte: "#2A3160" },
  distance: { label: "Distance", fond: "#E0F2FE", texte: "#075985" },
  direction: { label: "Direction", fond: "#F3E8FF", texte: "#6B21A8" },
  tablette1: { label: "Tablette 1", fond: "#F4EEE4", texte: "#4A4458" },
  tablette2: { label: "Tablette 2", fond: "#F4EEE4", texte: "#4A4458" },
  admin: { label: "Admin", fond: "#FDEBD3", texte: "#7A4508" },
};

/** Mot de passe provisoire lisible : 4 lettres + 4 chiffres (respecte la règle : 8 caractères, lettre et chiffre). */
function genererMotDePasse() {
  const lettres = "abcdefghjkmnpqrstuvwxyz";
  const a = crypto.getRandomValues(new Uint32Array(8));
  const l = Array.from(a.slice(0, 4), (n) => lettres[n % lettres.length]).join("");
  const c = Array.from(a.slice(4), (n) => String(n % 10)).join("");
  return l.charAt(0).toUpperCase() + l.slice(1) + c;
}

function Copier({ texte }: { texte: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Bouton
      variant="secondaire"
      taille="sm"
      icone={ok ? <Check size={16} /> : <Copy size={16} />}
      onClick={async () => {
        await navigator.clipboard.writeText(texte);
        setOk(true);
        setTimeout(() => setOk(false), 2000);
      }}
    >
      {ok ? "Copié" : "Copier"}
    </Bouton>
  );
}

type Action = { type: "lien" | "provisoire" | "retirer"; compte: CompteAdmin } | null;
/** Comment partent les liens : e-mail (SMTP), Airtable (champ « Lien magic Zesto » + automatisation Gmail), ou à copier. */
type Envoi = "email" | "airtable" | null;
type ResultatInvitations = { envoyes: { email: string; invitationLe: string | null }[]; echecs: string[] };

export default function Comptes() {
  const { me } = useSession();
  const toast = useToast();
  const { data, erreur, chargement, setData } = useDonnees(() => api<{ smtp: boolean; envoi: Envoi; comptes: CompteAdmin[] }>("/admin/comptes"));
  const [filtre, setFiltre] = useState<Filtre>("Tous");
  const [recherche, setRecherche] = useState("");
  const [action, setAction] = useState<Action>(null);
  const [lien, setLien] = useState<string | null>(null);
  const [mdp, setMdp] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [inviterTous, setInviterTous] = useState(false);

  const comptes = data?.comptes ?? [];
  const compte = (f: Filtre) =>
    comptes.filter((c) =>
      f === "Tous" ? true : f === "Tablettes" ? c.type === "tablette" : f === "Avec mot de passe" ? !!c.motDePasseLe : !c.motDePasseLe,
    ).length;
  const affiches = useMemo(() => {
    const s = recherche.trim().toLowerCase();
    return comptes.filter(
      (c) =>
        (filtre === "Tous" ||
          (filtre === "Tablettes" ? c.type === "tablette" : filtre === "Avec mot de passe" ? !!c.motDePasseLe : !c.motDePasseLe)) &&
        (!s || c.nom.toLowerCase().includes(s) || c.email.includes(s) || (c.service ?? "").toLowerCase().includes(s)),
    );
  }, [comptes, filtre, recherche]);

  const majCompte = (email: string, infos: Partial<CompteAdmin>) =>
    setData((d) => (d ? { ...d, comptes: d.comptes.map((c) => (c.email === email ? { ...c, ...infos } : c)) } : d));

  function ouvrir(type: NonNullable<Action>["type"], c: CompteAdmin) {
    setLien(null);
    setMdp(type === "provisoire" ? genererMotDePasse() : "");
    setAction({ type, compte: c });
  }

  async function executer(fn: () => Promise<void>) {
    setEnvoi(true);
    try {
      await fn();
    } catch (e) {
      toast("erreur", (e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  const fermer = () => setAction(null);
  // Salarié(e)s à inviter (estimation : une fiche avec deux adresses n'est invitée qu'une fois côté serveur)
  const aInviter = comptes.filter((c) => c.type === "salarie" && !c.motDePasseLe && !c.invitationLe).length;

  return (
    <section className="flex flex-col gap-5 pb-10">
      <EnTete
        titre="Comptes et mots de passe"
        sousTitre="Qui a accès à ZESTO. Les mots de passe restent dans ZESTO, ils ne sont jamais écrits dans Airtable."
        icone={<KeyRound size={24} aria-hidden />}
        action={
          data?.envoi === "email" && aInviter > 0 ? (
            <Bouton icone={<Send size={16} />} onClick={() => setInviterTous(true)}>
              Inviter les salarié(e)s sans mot de passe
            </Bouton>
          ) : undefined
        }
      />

      {/* Synthèse */}
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
        {[
          { label: "Comptes", valeur: compte("Tous"), fond: "#E8EAF3", texte: "#2A3160", Icone: UserRound },
          { label: "Avec mot de passe", valeur: compte("Avec mot de passe"), fond: "#E6F4EA", texte: "#1E6B34", Icone: LockKeyhole },
          { label: "Sans mot de passe", valeur: compte("Sans mot de passe"), fond: "#FDEBD3", texte: "#7A4508", Icone: KeyRound },
          { label: "Tablettes", valeur: compte("Tablettes"), fond: "#F4EEE4", texte: "#4A4458", Icone: Tablet },
        ].map((t) => (
          <div key={t.label} className="carte flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ background: t.fond, color: t.texte }}>
              <t.Icone size={20} aria-hidden />
            </span>
            <span className="flex flex-col">
              <span className="text-[22px] font-bold leading-[1.1]">{data ? t.valeur : "…"}</span>
              <span className="text-[13px] text-encre-douce">{t.label}</span>
            </span>
          </div>
        ))}
      </div>

      {me?.mdpParDefaut && (
        <div className="rounded-xl border border-brique-500/30 bg-brique-50 px-4 py-3 text-sm text-brique-600">
          Vous utilisez encore le mot de passe par défaut « admin ». Changez-le dans <Link to="/compte" className="font-semibold underline">Votre compte</Link>.
        </div>
      )}

      {data && !data.envoi && (
        <div className="rounded-xl border border-soleil-500/30 bg-soleil-50 px-4 py-3 text-sm text-soleil-600">
          Aucun envoi n'est possible : les liens s'affichent ici pour que vous les transmettiez vous-même (SMS, WhatsApp…).
        </div>
      )}
      {data?.envoi === "airtable" && (
        <div className="rounded-xl border border-creme-400 bg-white px-4 py-3 text-sm text-encre-moyen">
          Chaque fiche Salarié(e)s « Actif » a son lien magique dans le champ « Lien magic Zesto » : écrit automatiquement (dans les 5 minutes, de 6 h
          à 21 h) et changé chaque jour par sécurité (valable 24 h). Pour un compte qui a déjà un mot de passe, le lien sert à le réinitialiser. L'envoi se fait depuis Airtable (case à cocher de votre
          automatisation). Mot de passe oublié : « Nouveau lien » ici, puis renvoyez-le depuis Airtable, ou définissez un mot de passe.
        </div>
      )}

      {/* Filtres et recherche */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Filtrer les comptes" className="flex flex-wrap gap-2">
          {FILTRES.map((f) => (
            <button key={f} type="button" className="filtre" aria-pressed={filtre === f} onClick={() => setFiltre(f)}>
              {f} <span className="font-medium opacity-70">{data ? compte(f) : ""}</span>
            </button>
          ))}
        </div>
        <label className="relative min-w-[200px]" style={{ flex: "0 1 280px" }}>
          <span className="absolute left-3 top-1/2 flex -translate-y-1/2 text-encre-douce">
            <Search size={16} aria-hidden />
          </span>
          <input
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Nom, e-mail, service…"
            aria-label="Rechercher un compte"
            className="h-10 w-full rounded-[10px] border border-creme-400 bg-white pl-9 pr-3 text-sm text-nuit outline-none"
          />
        </label>
      </div>

      {chargement && <div className="carte p-6 text-sm text-encre-douce">Chargement des comptes…</div>}
      {erreur && <Erreur texte={erreur} />}

      {data && (
        <div className="carte overflow-hidden">
          {affiches.length === 0 && <p className="m-0 p-6 text-sm text-encre-douce">Aucun compte ne correspond.</p>}
          {affiches.map((c, i) => {
            const initiales = c.nom
              .split(/\s+/)
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();
            const moi = c.email === me?.email;
            return (
              <article key={c.email} className={`flex flex-wrap items-center gap-4 px-5 py-4 ${i ? "border-t border-creme-200" : ""}`}>
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-creme-200 text-sm font-bold text-encre-moyen">
                  {c.type === "tablette" ? <Tablet size={20} aria-hidden /> : c.type === "admin" ? <ShieldCheck size={20} aria-hidden /> : initiales}
                </span>
                <div className="flex min-w-0 flex-col gap-1" style={{ flex: "1 1 260px" }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold">{c.nom || c.email}</span>
                    {c.roles.map((r) => (
                      <span key={r} className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: ROLES[r]?.fond, color: ROLES[r]?.texte }}>
                        {ROLES[r]?.label ?? r}
                      </span>
                    ))}
                    {moi && <span className="text-xs text-encre-douce">(vous)</span>}
                  </div>
                  <span className="truncate text-[13px] text-encre-douce">
                    {c.email}
                    {c.service ? ` · ${c.service}` : ""}
                  </span>
                  <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {c.motDePasseLe ? (
                      <span className="font-semibold text-vert-700">Mot de passe défini le {dateHeure(c.motDePasseLe)}</span>
                    ) : c.lienErreur ? (
                      <span className="font-semibold text-brique-600">Lien magique non écrit dans Airtable : {c.lienErreur}</span>
                    ) : c.invitationLe ? (
                      <span className="font-semibold text-accent-700">
                        {data.envoi === "airtable" ? "Lien magique écrit dans Airtable le" : "Invitation envoyée le"} {dateHeure(c.invitationLe)}
                      </span>
                    ) : (
                      <span className="font-semibold text-accent-700">Pas encore de mot de passe</span>
                    )}
                    <span className="text-encre-douce">
                      {c.derniereConnexion ? `Dernière connexion : ${dateHeure(c.derniereConnexion)}` : "Jamais connecté(e)"}
                    </span>
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {/* Le compte local « admin » n'a pas d'adresse e-mail : pas d'invitation possible */}
                  {c.email.includes("@") && (
                    <Bouton variant="secondaire" taille="sm" icone={data.envoi ? <Mail size={16} /> : <Link2 size={16} />} onClick={() => ouvrir("lien", c)}>
                      {data.envoi === "airtable" ? "Nouveau lien" : data.envoi ? (c.invitationLe ? "Réinviter" : "Inviter") : "Lien"}
                    </Bouton>
                  )}
                  <Bouton variant="secondaire" taille="sm" icone={<LockKeyhole size={16} />} onClick={() => ouvrir("provisoire", c)}>
                    Mot de passe
                  </Bouton>
                  {c.motDePasseLe && !moi && (
                    <Bouton variant="fantome" taille="sm" icone={<UserX size={16} />} onClick={() => ouvrir("retirer", c)}>
                      Retirer
                    </Bouton>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Lien « Choisir mon mot de passe » */}
      <Fenetre ouvert={action?.type === "lien"} onFermer={fermer} titre={data?.envoi ? "Inviter sur ZESTO" : "Lien de mot de passe"}>
        {action && (
          <div className="space-y-4 text-sm">
            <p className="m-0">
              {data?.envoi === "email" ? (
                <>
                  <b>{action.compte.nom}</b> reçoit un e-mail de bienvenue à <b>{action.compte.email}</b> avec un lien pour choisir son mot de passe.
                </>
              ) : data?.envoi === "airtable" ? (
                <>
                  Un nouveau lien magique est écrit dans la fiche Airtable de <b>{action.compte.nom}</b> (champ « Lien magic Zesto ») ; l'ancien reste
                  valable jusqu'à son expiration. Envoyez-le ensuite depuis Airtable (case à cocher de votre automatisation). Le lien permet de choisir
                  son mot de passe.
                </>
              ) : (
                <>
                  Lien pour <b>{action.compte.nom}</b> ({action.compte.email}) : il permet de choisir son mot de passe.
                </>
              )}{" "}
              {data?.envoi === "airtable" ? "Lien valable 24 h (changé chaque jour), utilisable une seule fois." : "Lien valable 30 jours, utilisable une seule fois."}
            </p>
            {lien ? (
              <div className="space-y-2">
                <div className="break-all rounded-xl bg-creme-200 p-3 font-mono text-xs">{lien}</div>
                <div className="flex justify-end">
                  <Copier texte={lien} />
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {data?.envoi && (
                  <Bouton
                    icone={<Mail size={16} />}
                    chargement={envoi}
                    onClick={() =>
                      executer(async () => {
                        const r = await api<{ envoye: boolean; via?: Envoi; lien?: string } & Partial<CompteAdmin>>("/admin/comptes/lien", {
                          json: { email: action.compte.email, envoyer: true },
                        });
                        if (r.envoye && r.email) {
                          majCompte(r.email, { invitationLe: r.invitationLe ?? null });
                          toast("succes", r.via === "airtable" ? `Lien magique écrit dans la fiche de ${action.compte.nom}` : `Invitation envoyée à ${r.email}`);
                          fermer();
                        } else setLien(r.lien ?? null);
                      })
                    }
                  >
                    {data.envoi === "airtable" ? "Écrire un nouveau lien dans Airtable" : "Envoyer l'invitation par e-mail"}
                  </Bouton>
                )}
                <Bouton
                  variant={data?.envoi ? "secondaire" : "primaire"}
                  icone={<Link2 size={16} />}
                  chargement={envoi && !data?.envoi}
                  onClick={() =>
                    executer(async () => {
                      const r = await api<{ lien: string }>("/admin/comptes/lien", { json: { email: action.compte.email } });
                      setLien(r.lien);
                    })
                  }
                >
                  Créer un lien à copier
                </Bouton>
              </div>
            )}
          </div>
        )}
      </Fenetre>

      {/* Invitation groupée */}
      <Fenetre
        ouvert={inviterTous}
        onFermer={() => setInviterTous(false)}
        titre="Inviter les salarié(e)s sans mot de passe"
        pied={
          <>
            <Bouton variant="secondaire" onClick={() => setInviterTous(false)}>
              Annuler
            </Bouton>
            <Bouton
              icone={<Send size={16} />}
              chargement={envoi}
              onClick={() =>
                executer(async () => {
                  const r = await api<ResultatInvitations>("/admin/comptes/inviter", { json: {} });
                  r.envoyes.forEach((e) => majCompte(e.email, { invitationLe: e.invitationLe }));
                  const n = r.envoyes.length;
                  toast(
                    r.echecs.length ? "erreur" : "succes",
                    `${n} invitation${n > 1 ? "s" : ""} ${data?.envoi === "airtable" ? "transmise" : "envoyée"}${n > 1 ? "s" : ""}` +
                      (r.echecs.length ? ` · échec pour ${r.echecs.join(", ")}` : ""),
                  );
                  setInviterTous(false);
                })
              }
            >
              Envoyer les invitations
            </Bouton>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <p className="m-0">
            Chaque salarié(e) actif qui n'a pas encore de mot de passe et n'a jamais été invité(e) reçoit un lien magique pour choisir son mot de passe
            ({data?.envoi === "airtable" ? "valable 24 h" : "valable 30 jours"}){data?.envoi === "airtable" ? " : il est écrit dans sa fiche Airtable et votre automatisation l'envoie par e-mail" : " par e-mail"}.
            Une seule adresse par fiche Salarié(e)s.
          </p>
          <p className="m-0 text-encre-douce">Environ {aInviter} personne{aInviter > 1 ? "s" : ""}. Les tablettes et le compte admin ne sont pas concernés.</p>
        </div>
      </Fenetre>

      {/* Mot de passe provisoire */}
      <Fenetre
        ouvert={action?.type === "provisoire"}
        onFermer={fermer}
        titre="Mot de passe provisoire"
        pied={
          <>
            <Bouton variant="secondaire" onClick={fermer}>
              Annuler
            </Bouton>
            <Bouton
              chargement={envoi}
              onClick={() =>
                action &&
                executer(async () => {
                  const r = await api<Partial<CompteAdmin>>("/admin/comptes/mot-de-passe", { json: { email: action.compte.email, motDePasse: mdp } });
                  majCompte(action.compte.email, r);
                  toast("succes", "Mot de passe enregistré");
                  fermer();
                })
              }
            >
              Enregistrer
            </Bouton>
          </>
        }
      >
        {action && (
          <div className="space-y-3 text-sm">
            <p className="m-0">
              Nouveau mot de passe pour <b>{action.compte.nom}</b>. Communiquez-le à la personne : elle pourra le changer dans « Votre compte ». Ses appareils
              déjà connectés seront déconnectés.
            </p>
            <div className="flex gap-2">
              <input className="champ font-mono" value={mdp} onChange={(e) => setMdp(e.target.value)} aria-label="Mot de passe provisoire" />
              <Bouton variant="secondaire" taille="sm" className="h-auto" icone={<Wand2 size={16} />} onClick={() => setMdp(genererMotDePasse())} aria-label="Générer">
                <span className="sr-only">Générer</span>
              </Bouton>
              <Copier texte={mdp} />
            </div>
            <p className="m-0 text-xs text-encre-douce">8 caractères minimum, avec au moins une lettre et un chiffre.</p>
          </div>
        )}
      </Fenetre>

      {/* Retirer l'accès */}
      <Fenetre
        ouvert={action?.type === "retirer"}
        onFermer={fermer}
        titre="Retirer le mot de passe"
        pied={
          <>
            <Bouton variant="secondaire" onClick={fermer}>
              Annuler
            </Bouton>
            <Bouton
              variant="danger"
              chargement={envoi}
              onClick={() =>
                action &&
                executer(async () => {
                  const r = await api<Partial<CompteAdmin>>("/admin/comptes/retirer", { json: { email: action.compte.email } });
                  majCompte(action.compte.email, r);
                  toast("succes", "Mot de passe retiré");
                  fermer();
                })
              }
            >
              Retirer
            </Bouton>
          </>
        }
      >
        {action && (
          <p className="m-0 text-sm">
            Le mot de passe de <b>{action.compte.nom}</b> sera supprimé et tous ses appareils déconnectés. Pour revenir, il faudra refaire « Première connexion ».
            Pour couper définitivement l'accès, passez aussi sa fiche Salarié(e)s en « Non actif » dans Airtable.
          </p>
        )}
      </Fenetre>
    </section>
  );
}
