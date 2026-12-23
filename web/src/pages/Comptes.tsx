// Page « Comptes » (administrateurs) : qui utilise ZESTO, invitations et mots de passe.
// Une ligne par personne (une fiche Salarié(e)s peut avoir deux adresses), les cas à traiter en premier.
// Les mots de passe sont stockés par ZESTO (data/credentials.json), jamais dans Airtable.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, BellOff, Check, CheckCircle2, Clock, Copy, KeyRound, Link2, LockKeyhole, Mail, RefreshCw, Search, Send, Settings2, ShieldCheck, Tablet, UserPlus, UserX, Wand2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import { Badge, Bouton, EnTete, Erreur, Fenetre, useDonnees, useToast } from "../components/ui";
import type { CompteAdmin } from "@shared/types";

/** Comment partent les liens : e-mail (SMTP), automatisation Airtable (Gmail), ou à copier. */
type Envoi = "email" | "airtable" | null;
type Etat = "probleme" | "inviter" | "attente" | "actif";
type Filtre = "tous" | Etat;
type Tri = "priorite" | "nom" | "activite";

/** Une personne : son compte principal et, s'il y en a, ses autres adresses. */
interface Personne {
  id: string;
  nom: string;
  service: string | null;
  comptes: CompteAdmin[];
  principal: CompteAdmin;
  etat: Etat;
  vuLe: string | null;
  /** Précision affichée sous le nom. */
  detail: string;
  sansNotif: boolean;
}

const JOUR = 86_400_000;
const ORDRE: Record<Etat, number> = { probleme: 0, inviter: 1, attente: 2, actif: 3 };
const ETATS: Record<Etat, { label: string; fond: string; texte: string; Icone: typeof Check }> = {
  probleme: { label: "Problème d'envoi", fond: "#FCE8E3", texte: "#A23B22", Icone: AlertTriangle },
  inviter: { label: "À inviter", fond: "#FDEBD3", texte: "#7A4508", Icone: UserPlus },
  attente: { label: "Invitation envoyée", fond: "#E8EAF3", texte: "#2A3160", Icone: Clock },
  actif: { label: "Accès actif", fond: "#E6F4EA", texte: "#1E6B34", Icone: CheckCircle2 },
};

const dateHeure = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** « à l'instant », « il y a 3 h », « il y a 6 jours » */
function depuis(iso: string) {
  const ms = Date.now() - Date.parse(iso);
  if (ms < 5 * 60_000) return "à l'instant";
  if (ms < 3_600_000) return `il y a ${Math.floor(ms / 60_000)} min`;
  if (ms < JOUR) return `il y a ${Math.floor(ms / 3_600_000)} h`;
  const j = Math.floor(ms / JOUR);
  return `il y a ${j} jour${j > 1 ? "s" : ""}`;
}

/** Un e-mail Airtable part en quelques secondes : au-delà de 10 minutes, il est considéré comme bloqué. */
const envoiBloque = (c: CompteAdmin) => c.envoiEnAttente && (!c.envoiLe || Date.now() - Date.parse(c.envoiLe) > 10 * 60_000);

function versPersonne(comptes: CompteAdmin[]): Personne {
  const principal = comptes.find((c) => c.principal) ?? comptes[0];
  const avecMdp = comptes.filter((c) => c.motDePasseLe);
  const erreur = comptes.find((c) => c.lienErreur)?.lienErreur;
  const vuLe = comptes.map((c) => c.vuLe).filter((d): d is string => !!d).sort().at(-1) ?? null;
  const base = { id: principal.ficheId ?? principal.email, nom: principal.nom || principal.email, service: principal.service, comptes, principal, vuLe, sansNotif: false };
  if (envoiBloque(principal)) return { ...base, etat: "probleme", detail: "E-mail demandé mais pas parti : vérifiez l'automatisation « Mail invitation application »" };
  if (avecMdp.length)
    return { ...base, etat: "actif", detail: vuLe ? `Vu(e) ${depuis(vuLe)}` : "Mot de passe défini, pas encore connecté(e)", sansNotif: !comptes.some((c) => c.notifications) };
  if (erreur) return { ...base, etat: "probleme", detail: `Lien non écrit dans Airtable : ${erreur}` };
  if (principal.envoiLe)
    return { ...base, etat: "attente", detail: principal.envoiEnAttente ? "E-mail en cours d'envoi…" : `Invité(e) ${depuis(principal.envoiLe)}, mot de passe pas encore choisi` };
  return { ...base, etat: "inviter", detail: "Aucune invitation envoyée depuis ZESTO" };
}

/** Mot de passe provisoire lisible : 4 lettres + 4 chiffres (respecte la règle : 8 caractères, lettre et chiffre). */
function genererMotDePasse() {
  const lettres = "abcdefghjkmnpqrstuvwxyz";
  const a = crypto.getRandomValues(new Uint32Array(8));
  const l = Array.from(a.slice(0, 4), (n) => lettres[n % lettres.length]).join("");
  const c = Array.from(a.slice(4), (n) => String(n % 10)).join("");
  return l.charAt(0).toUpperCase() + l.slice(1) + c;
}

function Copier({ texte, label = "Copier" }: { texte: string; label?: string }) {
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
      {ok ? "Copié" : label}
    </Bouton>
  );
}

const messageInvitation = (c: CompteAdmin, lien: string) =>
  `Bonjour${c.prenom ? ` ${c.prenom}` : ""},\n\nVoici votre lien pour choisir votre mot de passe ZESTO, le portail de L'atelier du ferment :\n${lien}\n\nEnsuite, installez l'application sur votre téléphone (la page vous guide) et connectez-vous avec ${c.email}.\nLe lien est valable 30 jours et ne fonctionne qu'une fois.`;

export default function Comptes() {
  const { me } = useSession();
  const toast = useToast();
  const frais = useRef(false);
  const { data, erreur, chargement, recharger, setData } = useDonnees(() =>
    api<{ envoi: Envoi; comptes: CompteAdmin[] }>(`/admin/comptes${frais.current ? "?frais=1" : ""}`),
  );
  const [actualisation, setActualisation] = useState(false);
  const [filtre, setFiltre] = useState<Filtre>("tous");
  const [service, setService] = useState("");
  const [tri, setTri] = useState<Tri>("priorite");
  const [recherche, setRecherche] = useState("");
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [ouvertId, setOuvertId] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState<Personne[] | null>(null);
  const [progression, setProgression] = useState<{ fait: number; total: number } | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);

  const { personnes, partages } = useMemo(() => {
    const groupes = new Map<string, CompteAdmin[]>();
    const partages: CompteAdmin[] = [];
    for (const c of data?.comptes ?? []) {
      if (c.type !== "salarie") partages.push(c);
      else groupes.set(c.ficheId ?? c.email, [...(groupes.get(c.ficheId ?? c.email) ?? []), c]);
    }
    return { personnes: [...groupes.values()].map(versPersonne), partages };
  }, [data]);

  const services = useMemo(() => [...new Set(personnes.map((p) => p.service).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "fr")), [personnes]);
  const nb = (e: Etat) => personnes.filter((p) => p.etat === e).length;
  const affichees = useMemo(() => {
    const sansAccent = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const s = sansAccent(recherche.trim());
    return personnes
      .filter((p) => (filtre === "tous" || p.etat === filtre) && (!service || p.service === service) && (!s || sansAccent(`${p.nom} ${p.service ?? ""} ${p.comptes.map((c) => c.email).join(" ")}`).includes(s)))
      .sort((a, b) => {
        const nom = a.nom.localeCompare(b.nom, "fr");
        if (tri === "nom") return nom;
        if (tri === "activite") return (b.vuLe ?? "").localeCompare(a.vuLe ?? "") || nom;
        return ORDRE[a.etat] - ORDRE[b.etat] || nom;
      });
  }, [personnes, filtre, service, recherche, tri]);

  // La sélection ne porte que sur les lignes visibles : jamais d'envoi à quelqu'un qu'on ne voit pas
  useEffect(() => {
    setSelection((sel) => {
      const visibles = new Set(affichees.map((p) => p.id));
      const garde = [...sel].filter((id) => visibles.has(id));
      return garde.length === sel.size ? sel : new Set(garde);
    });
  }, [affichees]);

  const choisies = affichees.filter((p) => selection.has(p.id));
  const invitables = affichees.filter((p) => p.etat !== "actif");
  const toutCoche = invitables.length > 0 && invitables.every((p) => selection.has(p.id));
  const ouverte = personnes.find((p) => p.id === ouvertId) ?? null;
  const partageOuvert = partages.find((c) => c.email === ouvertId) ?? null;

  const majCompte = (email: string, infos: Partial<CompteAdmin>) =>
    setData((d) => (d ? { ...d, comptes: d.comptes.map((c) => (c.email === email ? { ...c, ...infos, email: c.email } : c)) } : d));

  async function actualiser() {
    setActualisation(true);
    frais.current = true;
    await recharger();
    setActualisation(false);
  }

  /** Envoie le lien à une personne ; lève une erreur si l'e-mail n'a pas pu être demandé. */
  async function envoyer(c: CompteAdmin) {
    const r = await api<{ envoye: boolean } & Partial<CompteAdmin>>("/admin/comptes/lien", { json: { email: c.email, envoyer: true } });
    if (!r.envoye) throw new Error("L'envoi n'est pas disponible : copiez le lien à la place.");
    majCompte(r.email ?? c.email, { ...infosDe(r), envoiEnAttente: data?.envoi === "airtable", lienErreur: null });
  }

  /** Relit Airtable un peu après un envoi, pour confirmer que les e-mails sont partis. */
  const verifierPlusTard = () => window.setTimeout(() => void actualiser(), 15_000);

  async function inviterUne(p: Personne) {
    if (!data?.envoi) return setOuvertId(p.id);
    setEnCours(p.id);
    try {
      await envoyer(p.principal);
      toast("succes", `Invitation demandée pour ${p.principal.email}`);
      verifierPlusTard();
    } catch (e) {
      toast("erreur", (e as Error).message);
    } finally {
      setEnCours(null);
    }
  }

  async function inviterGroupe(liste: Personne[]) {
    const echecs: string[] = [];
    setProgression({ fait: 0, total: liste.length });
    for (const [i, p] of liste.entries()) {
      try {
        await envoyer(p.principal);
      } catch {
        echecs.push(p.nom);
      }
      setProgression({ fait: i + 1, total: liste.length });
    }
    const ok = liste.length - echecs.length;
    toast(echecs.length ? "erreur" : "succes", `${ok} invitation${ok > 1 ? "s" : ""} demandée${ok > 1 ? "s" : ""}${echecs.length ? ` · échec : ${echecs.join(", ")}` : ""}`);
    setProgression(null);
    setConfirmer(null);
    setSelection(new Set());
    verifierPlusTard();
  }

  const cocher = (id: string) =>
    setSelection((sel) => {
      const n = new Set(sel);
      if (!n.delete(id)) n.add(id);
      return n;
    });

  const actifs = nb("actif");
  const pourcent = personnes.length ? Math.round((actifs / personnes.length) * 100) : 0;
  const aInviter = personnes.filter((p) => p.etat === "inviter");

  return (
    <section className="flex flex-col gap-5 pb-28">
      <EnTete
        titre="Comptes et accès"
        sousTitre="Qui utilise ZESTO, qui reste à inviter."
        icone={<KeyRound size={24} aria-hidden />}
        action={
          <div className="flex flex-wrap gap-2">
            <Bouton variant="secondaire" icone={<RefreshCw size={16} />} chargement={actualisation} onClick={actualiser}>
              Actualiser
            </Bouton>
            {data?.envoi && aInviter.length > 0 && (
              <Bouton icone={<Send size={16} />} onClick={() => setConfirmer(aInviter)}>
                {aInviter.length > 1 ? `Inviter les ${aInviter.length} restant(e)s` : "Inviter la dernière personne"}
              </Bouton>
            )}
          </div>
        }
      />

      {me?.mdpParDefaut && (
        <div className="rounded-xl border border-brique-500/30 bg-brique-50 px-4 py-3 text-sm text-brique-600">
          Vous utilisez encore le mot de passe par défaut « admin ». Changez-le dans <Link to="/compte" className="font-semibold underline">Votre compte</Link>.
        </div>
      )}
      {data && !data.envoi && (
        <div className="rounded-xl border border-soleil-500/30 bg-soleil-50 px-4 py-3 text-sm text-soleil-600">
          L'envoi d'e-mails n'est pas disponible : ouvrez « Gérer » pour copier un message prêt à transmettre (SMS, WhatsApp…).
        </div>
      )}

      {/* Avancement : chaque état est aussi un filtre */}
      {data && (
        <div className="carte flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="m-0 text-[15px]">
              <b className="text-[22px]">{actifs}</b> personne{actifs > 1 ? "s" : ""} sur {personnes.length} {actifs > 1 ? "ont" : "a"} accès à ZESTO
            </p>
            <span className="text-sm font-semibold text-vert-700">{pourcent} %</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-creme-200" role="progressbar" aria-valuenow={pourcent} aria-valuemin={0} aria-valuemax={100} aria-label="Salarié(e)s ayant un accès">
            <div className="h-full rounded-full bg-vert-700" style={{ width: `${pourcent}%` }} />
          </div>
          <div role="group" aria-label="Filtrer par état" className="flex flex-wrap gap-2">
            <button type="button" className="filtre" aria-pressed={filtre === "tous"} onClick={() => setFiltre("tous")}>
              Toutes <span className="font-medium opacity-70">{personnes.length}</span>
            </button>
            {(Object.keys(ETATS) as Etat[])
              .filter((e) => e !== "probleme" || nb(e) > 0 || filtre === e)
              .map((e) => {
                const { label, Icone } = ETATS[e];
                return (
                  <button key={e} type="button" className="filtre" aria-pressed={filtre === e} onClick={() => setFiltre(filtre === e ? "tous" : e)}>
                    <Icone size={14} aria-hidden /> {label} <span className="font-medium opacity-70">{nb(e)}</span>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* Recherche, service, tri */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-[200px] flex-1">
          <span className="absolute left-3 top-1/2 flex -translate-y-1/2 text-encre-douce">
            <Search size={16} aria-hidden />
          </span>
          <input
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Nom, e-mail, service…"
            aria-label="Rechercher une personne"
            className="h-10 w-full rounded-[10px] border border-creme-400 bg-white pl-9 pr-3 text-sm text-nuit outline-none focus:border-accent-500"
          />
        </label>
        <select value={service} onChange={(e) => setService(e.target.value)} aria-label="Service" className={SELECT}>
          <option value="">Tous les services</option>
          {services.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select value={tri} onChange={(e) => setTri(e.target.value as Tri)} aria-label="Trier" className={SELECT}>
          <option value="priorite">À traiter d'abord</option>
          <option value="nom">Par nom</option>
          <option value="activite">Vus récemment</option>
        </select>
      </div>

      {chargement && <div className="carte p-6 text-sm text-encre-douce">Chargement des comptes…</div>}
      {erreur && <Erreur texte={erreur} />}

      {data && (
        <div className="carte overflow-hidden">
          {data.envoi && invitables.length > 0 && (
            <label className="flex cursor-pointer items-center gap-3 border-b border-creme-200 bg-creme-50 px-5 py-3 text-[13px] font-semibold text-encre-moyen">
              <input
                type="checkbox"
                className="h-[18px] w-[18px] accent-accent-600"
                checked={toutCoche}
                onChange={() => setSelection(toutCoche ? new Set() : new Set(invitables.map((p) => p.id)))}
              />
              Tout sélectionner ({invitables.length} sans mot de passe)
            </label>
          )}
          {affichees.length === 0 && <p className="m-0 p-6 text-sm text-encre-douce">Personne ne correspond.</p>}
          {affichees.map((p) => {
            const { label, fond, texte, Icone } = ETATS[p.etat];
            return (
              <article key={p.id} className={`flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-creme-200 px-5 py-3.5 first:border-t-0 ${selection.has(p.id) ? "bg-accent-50/40" : ""}`}>
                {data.envoi && (
                  <input
                    type="checkbox"
                    className="h-[18px] w-[18px] flex-none accent-accent-600 disabled:opacity-0"
                    checked={selection.has(p.id)}
                    disabled={p.etat === "actif"}
                    onChange={() => cocher(p.id)}
                    aria-label={`Sélectionner ${p.nom}`}
                  />
                )}
                <div className="flex min-w-0 flex-col gap-0.5" style={{ flex: "1 1 240px" }}>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold">{p.nom}</span>
                    <Badge fond={fond} texte={texte}>
                      <Icone size={13} aria-hidden /> {label}
                    </Badge>
                    {p.sansNotif && (
                      <Badge>
                        <BellOff size={13} aria-hidden /> Sans notifications
                      </Badge>
                    )}
                  </span>
                  <span className="truncate text-[13px] text-encre-douce">
                    {[p.service, p.principal.email, p.comptes.length > 1 ? `+${p.comptes.length - 1} adresse` : ""].filter(Boolean).join(" · ")}
                  </span>
                  <span className={`text-[13px] ${p.etat === "probleme" ? "font-semibold text-brique-600" : "text-encre-moyen"}`}>{p.detail}</span>
                </div>
                <div className="flex gap-2">
                  {p.etat !== "actif" && data.envoi && (
                    <Bouton
                      variant={p.etat === "inviter" ? "primaire" : "secondaire"}
                      taille="sm"
                      icone={<Mail size={16} />}
                      chargement={enCours === p.id}
                      disabled={!!progression || (p.principal.envoiEnAttente && !envoiBloque(p.principal))}
                      onClick={() => inviterUne(p)}
                    >
                      {p.etat === "inviter" ? "Inviter" : "Relancer"}
                    </Bouton>
                  )}
                  <Bouton variant="secondaire" taille="sm" icone={<Settings2 size={16} />} onClick={() => setOuvertId(p.id)} aria-label={`Gérer ${p.nom}`}>
                    Gérer
                  </Bouton>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Tablettes et administrateur : à part, ils ne s'invitent pas */}
      {partages.length > 0 && filtre === "tous" && !service && !recherche.trim() && (
        <div>
          <h2 className="surtitre mb-3 mt-2">Tablettes et administration</h2>
          <div className="carte overflow-hidden">
            {partages.map((c) => (
              <article key={c.email} className="flex flex-wrap items-center gap-4 border-t border-creme-200 px-5 py-3.5 first:border-t-0">
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-creme-200 text-encre-moyen">
                  {c.type === "tablette" ? <Tablet size={18} aria-hidden /> : <ShieldCheck size={18} aria-hidden />}
                </span>
                <div className="flex min-w-0 flex-col" style={{ flex: "1 1 200px" }}>
                  <span className="text-[15px] font-semibold">
                    {c.nom} {c.email === me?.email && <span className="text-xs font-normal text-encre-douce">(vous)</span>}
                  </span>
                  <span className="text-[13px] text-encre-douce">
                    Identifiant : {c.email} · {c.motDePasseLe ? (c.vuLe ? `vu ${depuis(c.vuLe)}` : "jamais connecté") : "sans mot de passe"}
                  </span>
                </div>
                <Bouton variant="secondaire" taille="sm" icone={<Settings2 size={16} />} onClick={() => setOuvertId(c.email)} aria-label={`Gérer ${c.nom}`}>
                  Gérer
                </Bouton>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Barre d'action de la sélection */}
      {choisies.length > 0 && (
        <div className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 lg:bottom-6 lg:pl-64">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-nuit px-4 py-3 text-sm text-white shadow-une">
            <b>
              {choisies.length} sélectionné{choisies.length > 1 ? "s" : ""}
            </b>
            <button type="button" className="px-2 font-semibold text-nuit-texte underline" onClick={() => setSelection(new Set())}>
              Annuler
            </button>
            <Bouton taille="sm" icone={<Send size={16} />} onClick={() => setConfirmer(choisies)}>
              Envoyer l'invitation
            </Bouton>
          </div>
        </div>
      )}

      {/* Confirmation de l'envoi groupé */}
      <Fenetre
        ouvert={!!confirmer}
        onFermer={() => !progression && setConfirmer(null)}
        titre={`Inviter ${confirmer?.length ?? 0} personne${(confirmer?.length ?? 0) > 1 ? "s" : ""}`}
        pied={
          <>
            <Bouton variant="secondaire" disabled={!!progression} onClick={() => setConfirmer(null)}>
              Annuler
            </Bouton>
            <Bouton icone={<Send size={16} />} chargement={!!progression} onClick={() => confirmer && inviterGroupe(confirmer)}>
              {progression ? `${progression.fait} / ${progression.total}` : "Envoyer"}
            </Bouton>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <p className="m-0">
            Chaque personne reçoit un e-mail avec un lien pour choisir son mot de passe ({data?.envoi === "airtable" ? "valable 24 h" : "valable 30 jours"}). Gardez cette page ouverte pendant l'envoi.
          </p>
          <ul className="m-0 max-h-60 list-none space-y-1 overflow-y-auto rounded-xl bg-creme-200 p-3">
            {confirmer?.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-x-3">
                <b>{p.nom}</b> <span className="text-encre-douce">{p.principal.email}</span>
              </li>
            ))}
          </ul>
        </div>
      </Fenetre>

      <Gerer
        key={ouvertId ?? ""}
        nom={ouverte?.nom ?? partageOuvert?.nom ?? ""}
        comptes={ouverte?.comptes ?? (partageOuvert ? [partageOuvert] : [])}
        envoi={data?.envoi ?? null}
        moi={me?.email}
        onFermer={() => setOuvertId(null)}
        onEnvoyer={async (c) => {
          await envoyer(c);
          verifierPlusTard();
        }}
        majCompte={majCompte}
      />
    </section>
  );
}

const SELECT = "h-10 rounded-[10px] border border-creme-400 bg-white px-3 text-sm text-nuit outline-none focus:border-accent-500";

/** Ne garde que les dates renvoyées par le serveur (la réponse contient aussi des indicateurs). */
const infosDe = (r: Partial<CompteAdmin>): Partial<CompteAdmin> => ({
  motDePasseLe: r.motDePasseLe ?? null,
  derniereConnexion: r.derniereConnexion ?? null,
  invitationLe: r.invitationLe ?? null,
  envoiLe: r.envoiLe ?? null,
  vuLe: r.vuLe ?? null,
});

/** Fenêtre « Gérer » : toutes les actions sur une personne, une tablette ou l'administrateur. */
function Gerer({
  nom,
  comptes,
  envoi,
  moi,
  onFermer,
  onEnvoyer,
  majCompte,
}: {
  nom: string;
  comptes: CompteAdmin[];
  envoi: Envoi;
  moi?: string;
  onFermer: () => void;
  onEnvoyer: (c: CompteAdmin) => Promise<void>;
  majCompte: (email: string, infos: Partial<CompteAdmin>) => void;
}) {
  const toast = useToast();
  const [email, setEmail] = useState(() => (comptes.find((x) => x.motDePasseLe) ?? comptes.find((x) => x.principal) ?? comptes[0])?.email ?? "");
  const [vue, setVue] = useState<"menu" | "lien" | "provisoire" | "enregistre" | "retirer">("menu");
  const [lien, setLien] = useState("");
  const [mdp, setMdp] = useState("");
  const [occupe, setOccupe] = useState("");
  const c = comptes.find((x) => x.email === email) ?? comptes[0];

  async function executer(quoi: string, fn: () => Promise<void>) {
    setOccupe(quoi);
    try {
      await fn();
    } catch (e) {
      toast("erreur", (e as Error).message);
    } finally {
      setOccupe("");
    }
  }
  const retour = (
    <Bouton variant="secondaire" onClick={() => setVue("menu")}>
      Retour
    </Bouton>
  );

  return (
    <Fenetre
      ouvert={comptes.length > 0}
      onFermer={onFermer}
      titre={nom}
      pied={
        vue === "provisoire" ? (
          <>
            {retour}
            <Bouton
              chargement={occupe === "mdp"}
              onClick={() =>
                executer("mdp", async () => {
                  majCompte(c.email, infosDe(await api<Partial<CompteAdmin>>("/admin/comptes/mot-de-passe", { json: { email: c.email, motDePasse: mdp } })));
                  setVue("enregistre");
                })
              }
            >
              Enregistrer
            </Bouton>
          </>
        ) : vue === "retirer" ? (
          <>
            {retour}
            <Bouton
              variant="danger"
              chargement={occupe === "retirer"}
              onClick={() =>
                executer("retirer", async () => {
                  majCompte(c.email, { ...infosDe(await api<Partial<CompteAdmin>>("/admin/comptes/retirer", { json: { email: c.email } })), notifications: false });
                  toast("succes", "Accès retiré");
                  onFermer();
                })
              }
            >
              Retirer l'accès
            </Bouton>
          </>
        ) : vue === "lien" || vue === "enregistre" ? (
          <Bouton onClick={onFermer}>Terminé</Bouton>
        ) : undefined
      }
    >
      {c && vue === "menu" && (
        <div className="space-y-4 text-sm">
          {comptes.length > 1 && (
            <div role="group" aria-label="Adresse concernée" className="space-y-2">
              {comptes.map((x) => (
                <label key={x.email} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 ${x.email === c.email ? "border-accent-500 bg-accent-50/40" : "border-creme-400"}`}>
                  <input type="radio" name="adresse" className="accent-accent-600" checked={x.email === c.email} onChange={() => setEmail(x.email)} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{x.email}</span>
                    <span className="text-xs text-encre-douce">
                      {x.principal ? "Adresse principale" : "Deuxième adresse"} · {x.motDePasseLe ? "mot de passe défini" : "sans mot de passe"}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xl bg-creme-200 p-3 text-[13px]">
            {[
              [c.email.includes("@") ? "E-mail" : "Identifiant", c.email],
              ["Mot de passe", c.motDePasseLe ? `défini le ${dateHeure(c.motDePasseLe)}` : "aucun"],
              ["Dernière connexion", c.derniereConnexion ? dateHeure(c.derniereConnexion) : "jamais"],
              ["Dernier passage", c.vuLe ? depuis(c.vuLe) : "jamais"],
              ...(c.type === "salarie" ? [["Notifications", c.notifications ? "activées" : "non activées"]] : []),
              ...(c.envoiLe ? [["Dernier e-mail demandé", dateHeure(c.envoiLe)]] : []),
            ].map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-encre-douce">{k}</dt>
                <dd className="m-0 min-w-0 break-words font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-2">
            {c.email.includes("@") && envoi && (envoi === "email" || c.principal) && (
              <Bouton
                icone={<Mail size={16} />}
                chargement={occupe === "envoi"}
                onClick={() =>
                  executer("envoi", async () => {
                    await onEnvoyer(c);
                    toast("succes", `E-mail demandé pour ${c.email}`);
                    onFermer();
                  })
                }
              >
                {c.motDePasseLe ? "Envoyer un lien de réinitialisation" : "Envoyer l'invitation par e-mail"}
              </Bouton>
            )}
            {c.email.includes("@") && (
              <Bouton
                variant="secondaire"
                icone={<Link2 size={16} />}
                chargement={occupe === "lien"}
                onClick={() =>
                  executer("lien", async () => {
                    setLien((await api<{ lien: string }>("/admin/comptes/lien", { json: { email: c.email } })).lien);
                    setVue("lien");
                  })
                }
              >
                Préparer un message à copier (SMS, WhatsApp)
              </Bouton>
            )}
            <Bouton
              variant="secondaire"
              icone={<LockKeyhole size={16} />}
              onClick={() => {
                setMdp(genererMotDePasse());
                setVue("provisoire");
              }}
            >
              Définir un mot de passe
            </Bouton>
            {c.motDePasseLe && c.email !== moi && (
              <Bouton variant="fantome" className="text-brique-600" icone={<UserX size={16} />} onClick={() => setVue("retirer")}>
                Retirer l'accès
              </Bouton>
            )}
          </div>
        </div>
      )}

      {c && vue === "lien" && (
        <div className="space-y-3 text-sm">
          <p className="m-0">Message prêt à envoyer. Le lien est personnel, valable 30 jours, utilisable une seule fois.</p>
          <div className="whitespace-pre-wrap break-words rounded-xl bg-creme-200 p-3 text-[13px]">{messageInvitation(c, lien)}</div>
          <div className="flex flex-wrap justify-end gap-2">
            <Copier texte={lien} label="Copier le lien seul" />
            <Copier texte={messageInvitation(c, lien)} label="Copier le message" />
          </div>
        </div>
      )}

      {c && (vue === "provisoire" || vue === "enregistre") && (
        <div className="space-y-3 text-sm">
          <p className="m-0">
            {vue === "enregistre" ? (
              <>
                <b>C'est enregistré.</b> Transmettez ce mot de passe maintenant : il ne sera plus affiché.
              </>
            ) : (
              <>
                Nouveau mot de passe pour <b>{c.email}</b>. Les appareils déjà connectés seront déconnectés.
              </>
            )}
          </p>
          <div className="flex gap-2">
            <input className="champ font-mono" value={mdp} readOnly={vue === "enregistre"} onChange={(e) => setMdp(e.target.value)} aria-label="Mot de passe" />
            {vue === "provisoire" ? (
              <Bouton variant="secondaire" taille="sm" className="h-auto" icone={<Wand2 size={16} />} onClick={() => setMdp(genererMotDePasse())}>
                <span className="sr-only">Générer</span>
              </Bouton>
            ) : (
              <Copier texte={mdp} />
            )}
          </div>
          {vue === "provisoire" && <p className="m-0 text-xs text-encre-douce">8 caractères minimum, avec au moins une lettre et un chiffre.</p>}
        </div>
      )}

      {c && vue === "retirer" && (
        <p className="m-0 text-sm">
          Le mot de passe de <b>{c.email}</b> sera supprimé, tous ses appareils déconnectés et leurs notifications coupées.
          {c.type === "salarie" && " Pour couper définitivement l'accès, passez aussi sa fiche en « Non actif » dans Airtable : sinon, un nouveau lien pourra lui être envoyé."}
        </p>
      )}
    </Fenetre>
  );
}
