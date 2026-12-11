// Calendrier mensuel de mes journées (remplace le bloc Calendrier Softr sur la table Pointeuse).
// Services Production et Logistique : un second onglet affiche le planning de production de l'équipe.

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../api";
import { Badge, Bouton, Chargement, EnTete, Erreur, Fenetre, useDonnees } from "../components/ui";
import { ajouterJours, aujourdhuiParis, couleurEtiquette, dateLongue, heure, lundi, moisAnnee } from "../lib/format";
import { PlanningProduction } from "../components/PlanningProduction";
import { aRole, useSession } from "../session";
import { SERVICES_PLANNING_PRODUCTION, type Pointage } from "@shared/types";

const JOURS_COURTS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function premierDuMois(d: string) {
  return d.slice(0, 8) + "01";
}
function moisSuivant(d: string, n: number) {
  const [y, m] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
}

export default function Planning() {
  const { me } = useSession();
  // Même règle que la route /planning-production (qui reste seule juge de l'accès)
  const production = SERVICES_PLANNING_PRODUCTION.includes((me?.service ?? "").trim().toLocaleLowerCase("fr")) || aRole(me, "admin");
  const [onglet, setOnglet] = useState<"moi" | "production">("moi");
  if (!production) return <MonPlanning />;
  return (
    <>
      <EnTete
        titre={onglet === "moi" ? "Mon planning" : "Planning production"}
        sousTitre={onglet === "moi" ? "Vos journées prévues et réalisées." : "Les horaires prévus de l'équipe, semaine par semaine."}
      />
      <div className="mb-5 flex gap-2" role="tablist" aria-label="Planning affiché">
        {(
          [
            ["moi", "Mon planning"],
            ["production", "Planning production"],
          ] as const
        ).map(([cle, libelle]) => (
          <button key={cle} role="tab" aria-selected={onglet === cle} aria-pressed={onglet === cle} className="filtre" onClick={() => setOnglet(cle)}>
            {libelle}
          </button>
        ))}
      </div>
      {onglet === "moi" ? <MonPlanning sansEnTete /> : <PlanningProduction />}
    </>
  );
}

function MonPlanning({ sansEnTete = false }: { sansEnTete?: boolean }) {
  const today = aujourdhuiParis();
  const [mois, setMois] = useState(() => premierDuMois(today));
  const debut = lundi(mois);
  const fin = ajouterJours(debut, 41);
  const { data, erreur, chargement } = useDonnees(() => api<Pointage[]>(`/pointeuse/periode?from=${debut}&to=${fin}`), [mois]);
  const [detail, setDetail] = useState<Pointage | null>(null);
  const parDate = useMemo(() => new Map((data ?? []).map((p) => [p.date, p])), [data]);
  const legende = useMemo(() => [...new Set((data ?? []).map((p) => p.etiquette).filter(Boolean))] as string[], [data]);

  return (
    <>
      {!sansEnTete && <EnTete titre="Mon planning" sousTitre="Vos journées prévues et réalisées." />}
      <div className="mb-4 flex items-center justify-between">
        <Bouton variant="secondaire" taille="sm" onClick={() => setMois(moisSuivant(mois, -1))} aria-label="Mois précédent">
          <ChevronLeft className="h-4 w-4" />
        </Bouton>
        <h2 className="text-xl capitalize">{moisAnnee(mois)}</h2>
        <Bouton variant="secondaire" taille="sm" onClick={() => setMois(moisSuivant(mois, 1))} aria-label="Mois suivant">
          <ChevronRight className="h-4 w-4" />
        </Bouton>
      </div>
      {erreur && <Erreur texte={erreur} />}
      <div className="carte overflow-hidden">
        <div className="grid grid-cols-7 border-b border-creme-200 bg-creme-50 text-center text-xs font-medium text-encre-douce">
          {JOURS_COURTS.map((j) => (
            <div key={j} className="py-2">
              {j}
            </div>
          ))}
        </div>
        {chargement ? (
          <Chargement />
        ) : (
          <div className="grid grid-cols-7">
            {Array.from({ length: 42 }, (_, i) => {
              const d = ajouterJours(debut, i);
              const p = parDate.get(d);
              const horsMois = d.slice(0, 7) !== mois.slice(0, 7);
              const c = couleurEtiquette(p?.etiquette);
              return (
                <button
                  key={d}
                  disabled={!p}
                  onClick={() => p && setDetail(p)}
                  className={`flex min-h-[64px] flex-col items-start gap-1 border-b border-r border-creme-200 p-1.5 text-left sm:min-h-[92px] sm:p-2 ${horsMois ? "bg-creme-50/60 text-encre-pale" : ""} ${p ? "hover:bg-creme-50" : ""}`}
                >
                  <span
                    className={`text-xs tabular-nums ${d === today ? "flex h-6 w-6 items-center justify-center rounded-full bg-accent-600 font-semibold text-white" : ""}`}
                  >
                    {Number(d.slice(8))}
                  </span>
                  {p?.etiquette && (
                    <span className="w-full truncate rounded-md px-1 py-0.5 text-[10px] font-medium sm:text-xs" style={{ background: c.fond, color: c.texte }}>
                      {p.etiquette}
                    </span>
                  )}
                  {p?.arrivee && <span className="hidden text-[11px] text-encre-douce sm:block">{heure(p.arrivee)} – {heure(p.sortie)}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {legende.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {legende.map((e) => (
            <Badge key={e} fond={couleurEtiquette(e).fond} texte={couleurEtiquette(e).texte}>
              {e}
            </Badge>
          ))}
        </div>
      )}
      <Fenetre ouvert={!!detail} onFermer={() => setDetail(null)} titre={detail ? dateLongue(detail.date) : ""}>
        {detail && (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[
              ["Étiquette", detail.etiquette ?? "—"],
              ["Arrivée", heure(detail.arrivee)],
              ["Pause", detail.pause ? `${detail.pause} min` : "—"],
              ["Sortie", heure(detail.sortie)],
              ["Validation", detail.validationManager ? "Validé par le manager" : "En attente"],
            ].map(([l, v]) => (
              <div key={l}>
                <dt className="text-xs text-encre-douce">{l}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
            {detail.commentaireManager && (
              <div className="col-span-2">
                <dt className="text-xs text-encre-douce">Commentaire manager</dt>
                <dd className="whitespace-pre-wrap">{detail.commentaireManager}</dd>
              </div>
            )}
          </dl>
        )}
      </Fenetre>
    </>
  );
}
