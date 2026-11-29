// Page Informations : reprise du bloc Softr « Mon profil et mes contrats » (design « Nuit et ambre »).

import type { ReactNode } from "react";
import { Mail, Phone, MapPin, Cake, UserRound, Briefcase, Building2, Shield, Star, UserPlus, AlertTriangle, FileText, CalendarDays, Clock } from "lucide-react";
import { api } from "../api";
import { useSession } from "../session";
import { useDonnees } from "../components/ui";
import { horaire } from "../lib/format";
import type { Contrat, Employee } from "@shared/types";

const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

function dateLongue(s: string | null) {
  if (!s) return "";
  const d = new Date(s.slice(0, 10) + "T12:00:00Z");
  return isNaN(d.getTime()) ? s : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
// Date de naissance saisie en texte « JJ/MM/AAAA » -> « 10 novembre 2005 »
function dateNaissance(s: string | null) {
  const m = (s ?? "").trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return s ?? "";
  return dateLongue(`${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
}

function Tuile({ icone, label, valeur, href, large }: { icone: ReactNode; label: string; valeur: string; href?: string; large?: boolean }) {
  const contenu = (
    <>
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-accent-50 text-accent-600">{icone}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xs text-encre-douce">{label}</span>
        <span className="truncate text-[15px] font-semibold text-nuit">{valeur}</span>
      </span>
    </>
  );
  const cls = `flex min-w-0 items-center gap-3 rounded-[14px] bg-creme px-4 py-3.5 ${large ? "col-span-full" : ""}`;
  return href ? (
    <a href={href} className={cls}>
      {contenu}
    </a>
  ) : (
    <div className={cls}>{contenu}</div>
  );
}

function Pastille({ children, fond, texte, icone }: { children: ReactNode; fond: string; texte: string; icone: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold" style={{ background: fond, color: texte }}>
      {icone}
      {children}
    </span>
  );
}

const grille = { gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" };

export default function Informations() {
  const { me } = useSession();
  const { data, erreur } = useDonnees(() => api<{ employee: Employee | null; contrats: Contrat[] }>("/profil"));
  const e = data?.employee;

  if (data && !e)
    return <div className="py-12 text-center text-encre-douce">Connectez-vous pour voir vos informations.</div>;

  const nomComplet = e ? [e.prenom, e.nom].filter(Boolean).join(" ") || "Salarié(e)" : "";
  const initiales = nomComplet
    .split(/\s+/)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const naissance = dateNaissance(e?.dateNaissance ?? null);
  const autorisations = e
    ? [
        e.fermerSeul && { label: "Autorisé(e) à fermer seul(e)", fond: "#E6F4EA", texte: "#1E6B34", icone: <Shield size={14} aria-hidden /> },
        e.prioritaireOuverture && { label: "Prioritaire à l'ouverture (7h)", fond: "#FDEBD3", texte: "#7A4508", icone: <Star size={14} aria-hidden /> },
        e.remplacantOuverture && { label: "Remplaçant(e) d'ouverture", fond: "#E8EAF3", texte: "#2A3160", icone: <UserPlus size={14} aria-hidden /> },
        e.securiteStricte && { label: "Ne doit jamais être seul(e)", fond: "#FCE8E3", texte: "#A23B22", icone: <AlertTriangle size={14} aria-hidden /> },
      ].filter((a): a is { label: string; fond: string; texte: string; icone: React.ReactElement } => !!a)
    : [];
  const statut = e?.statut?.trim() ?? "";
  const actif = statut.toLowerCase() === "actif";

  return (
    <section className="flex flex-col gap-6 pb-10" aria-label="Mon profil et mes contrats">
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-[28px] font-bold leading-[1.2] tracking-[-0.02em]">Mon profil et mes contrats</h1>
        <p className="m-0 text-[15px] text-encre-douce">Vos informations personnelles et vos contrats de travail</p>
      </header>

      {erreur && <div className="carte p-6 text-sm text-brique-700">{erreur}</div>}
      {!data && !erreur && <div className="carte p-6 text-sm text-encre-douce">Chargement…</div>}

      {e && (
        <>
          {/* Carte profil */}
          <div className="carte overflow-hidden">
            <div className="flex flex-wrap items-center gap-5 bg-nuit px-7 pb-6 pt-7 text-white">
              <div className="flex h-[88px] w-[88px] flex-none items-center justify-center overflow-hidden rounded-3xl border-[3px] border-white/[0.18] bg-accent-600 text-[30px] font-bold">
                {e.photoUrl ? <img src={e.photoUrl} alt="" width={88} height={88} className="h-full w-full object-cover" /> : initiales}
              </div>
              <div className="flex min-w-0 flex-col gap-2" style={{ flex: "1 1 260px" }}>
                <h2 className="m-0 text-2xl font-bold leading-[1.2] text-white">{nomComplet}</h2>
                <div className="flex flex-wrap gap-4 text-sm text-nuit-texte">
                  {e.poste?.trim() && (
                    <span className="inline-flex items-center gap-1.5">
                      <Briefcase size={16} aria-hidden />
                      {e.poste.trim()}
                    </span>
                  )}
                  {e.service?.trim() && (
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 size={16} aria-hidden />
                      {e.service.trim()}
                    </span>
                  )}
                </div>
                {(statut || e.anciennete) && (
                  <div className="flex flex-wrap gap-2">
                    {statut && (
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${actif ? "bg-vert-50 text-vert-700" : "bg-white/[0.14] text-white"}`}>{statut}</span>
                    )}
                    {e.anciennete && <span className="rounded-full bg-white/[0.14] px-2.5 py-1 text-xs font-semibold">Ancienneté {e.anciennete}</span>}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-5 p-6">
              <div className="flex flex-col gap-3">
                <h3 className="surtitre m-0">Coordonnées</h3>
                <div className="grid gap-2.5" style={grille}>
                  {me?.email && <Tuile icone={<Mail size={18} aria-hidden />} label="E-mail principal" valeur={me.email} />}
                  {e.email2 && <Tuile icone={<Mail size={18} aria-hidden />} label="E-mail secondaire" valeur={e.email2} />}
                  {e.telephone && <Tuile icone={<Phone size={18} aria-hidden />} label="Téléphone" valeur={e.telephone} href={"tel:" + e.telephone.replace(/\s/g, "")} />}
                  {naissance && <Tuile icone={<Cake size={18} aria-hidden />} label="Date de naissance" valeur={naissance} />}
                  {e.adresse && <Tuile icone={<MapPin size={18} aria-hidden />} label="Adresse postale" valeur={e.adresse} large />}
                </div>
              </div>

              {(e.responsable || e.emailResponsable) && (
                <div className="flex flex-col gap-3">
                  <h3 className="surtitre m-0">Responsable</h3>
                  <div className="grid gap-2.5" style={grille}>
                    {e.responsable && <Tuile icone={<UserRound size={18} aria-hidden />} label="Nom" valeur={e.responsable} />}
                    {e.emailResponsable && (
                      <Tuile icone={<Mail size={18} aria-hidden />} label="E-mail" valeur={e.emailResponsable} href={"mailto:" + e.emailResponsable.split(",")[0].trim()} />
                    )}
                  </div>
                </div>
              )}

              {autorisations.length > 0 && (
                <div className="flex flex-col gap-3">
                  <h3 className="surtitre m-0">Autorisations</h3>
                  <div className="flex flex-wrap gap-2">
                    {autorisations.map((a) => (
                      <Pastille key={a.label} fond={a.fond} texte={a.texte} icone={a.icone}>
                        {a.label}
                      </Pastille>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Contrats */}
          <div className="flex flex-col gap-3">
            <h2 className="m-0 text-lg font-bold">Mes contrats</h2>
            {data!.contrats.length === 0 && <div className="carte p-6 text-sm text-encre-douce">Aucun contrat enregistré.</div>}
            {data!.contrats.map((c) => {
              const type = c.type?.trim() || "Contrat";
              const st = c.statut?.trim() ?? "";
              const enCours = st.toLowerCase().startsWith("actif");
              const hebdo = c.tempsHebdo?.trim();
              return (
                <article key={c.id} className="carte flex flex-col gap-[18px] p-6" style={{ borderColor: enCours ? "#BFE3C9" : undefined }}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px] bg-accent-50 text-accent-600">
                        <FileText size={22} aria-hidden />
                      </span>
                      <div className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="m-0 text-lg font-bold">{type}</h3>
                          {st && (
                            <span className={`rounded-full px-2.5 py-[3px] text-xs font-semibold ${enCours ? "bg-vert-50 text-vert-700" : "bg-creme-200 text-encre-moyen"}`}>
                              {enCours ? "En cours" : st}
                            </span>
                          )}
                        </div>
                        {hebdo && (
                          <span className="inline-flex items-center gap-1.5 text-sm text-encre-douce">
                            <Clock size={15} aria-hidden />
                            {hebdo} h par semaine
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {c.dateEmbauche && (
                        <div className="rounded-xl bg-creme px-3.5 py-2.5">
                          <div className="text-xs text-encre-douce">Début</div>
                          <div className="text-sm font-semibold">{dateLongue(c.dateEmbauche)}</div>
                        </div>
                      )}
                      {c.dateSortie && (
                        <div className="rounded-xl bg-creme px-3.5 py-2.5">
                          <div className="text-xs text-encre-douce">Fin</div>
                          <div className="text-sm font-semibold">{dateLongue(c.dateSortie)}</div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <span className="surtitre inline-flex items-center gap-1.5">
                      <CalendarDays size={15} aria-hidden />
                      Horaires contractuels
                    </span>
                    <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(92px, 1fr))" }}>
                      {JOURS.map((jour, i) => {
                        const h = c.horaires[i] ?? { arrivee: null, depart: null };
                        const travaille = h.arrivee != null || h.depart != null;
                        return (
                          <div
                            key={jour}
                            className="rounded-xl px-2.5 py-3 text-center"
                            style={{ background: travaille ? "#FFF6EA" : "#F7F3EC", border: travaille ? "1px solid #F1D9B8" : "1px solid transparent" }}
                          >
                            <div className="text-xs font-bold" style={{ color: travaille ? "#7A4508" : "#A39C8F" }}>
                              {jour}
                            </div>
                            {travaille ? (
                              <div className="mt-1.5 text-[15px] font-semibold tabular-nums">
                                {horaire(h.arrivee)} – {horaire(h.depart)}
                              </div>
                            ) : (
                              <div className="mt-1.5 text-[13px] text-encre-pale">Repos</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
