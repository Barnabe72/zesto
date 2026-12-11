// Calendrier mensuel de mes journées (remplace le bloc Calendrier Softr sur la table Pointeuse).
// Services Production et Logistique : chaque journée affiche en plus l'horaire prévu (planning de production)
// à côté des heures réellement pointées. Chacun ne voit que ses propres journées.

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock3, Coffee } from "lucide-react";
import { api } from "../api";
import { Badge, Bouton, Chargement, EnTete, Erreur, Fenetre, useDonnees } from "../components/ui";
import { ajouterJours, aujourdhuiParis, couleurEtiquette, dateLongue, heure, lundi, moisAnnee } from "../lib/format";
import { aUnHorairePrevu, couleurActivite, COULEURS_ACTIVITE, estVerrouille, formaterMinutes, formaterPause, minutesPrevues } from "../lib/planningProduction";
import { useSession } from "../session";
import { SERVICES_PLANNING_PRODUCTION, type JourPlanningProduction, type PlanningProduction, type Pointage } from "@shared/types";

const JOURS_COURTS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function premierDuMois(d: string) {
  return d.slice(0, 8) + "01";
}
function moisSuivant(d: string, n: number) {
  const [y, m] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
}

/** Horaire prévu d'une journée, s'il y en a un à afficher (journée existante, non verrouillée). */
const prevuAffichable = (j: JourPlanningProduction | undefined) => (j && j.existe && !estVerrouille(j) && aUnHorairePrevu(j) ? j : null);

export default function Planning() {
  const { me } = useSession();
  // Même règle que la route /planning-production (qui reste seule juge de l'accès)
  const production = !!me?.employeeId && SERVICES_PLANNING_PRODUCTION.includes((me.service ?? "").trim().toLocaleLowerCase("fr"));

  const today = aujourdhuiParis();
  const [mois, setMois] = useState(() => premierDuMois(today));
  const debut = lundi(mois);
  const fin = ajouterJours(debut, 41);
  const { data, erreur, chargement } = useDonnees(() => api<Pointage[]>(`/pointeuse/periode?from=${debut}&to=${fin}`), [mois]);
  // Horaires prévus : chargés à part, pour que le calendrier s'affiche même si cette lecture échoue
  const prevus = useDonnees(
    () => (production ? api<PlanningProduction>(`/planning-production?from=${debut}&to=${fin}`) : Promise.resolve(null)),
    [mois, production],
  );
  const [detail, setDetail] = useState<string | null>(null);
  const parDate = useMemo(() => new Map((data ?? []).map((p) => [p.date, p])), [data]);
  const prevuParDate = useMemo(() => new Map((prevus.data?.lignes[0]?.jours ?? []).map((j) => [j.date, j])), [prevus.data]);
  const legende = useMemo(() => [...new Set((data ?? []).map((p) => p.etiquette).filter(Boolean))] as string[], [data]);

  const pointage = detail ? parDate.get(detail) : undefined;
  const jourPrevu = detail ? prevuParDate.get(detail) : undefined;
  const prevuDetail = prevuAffichable(jourPrevu);

  return (
    <>
      <EnTete titre="Mon planning" sousTitre="Vos journées prévues et réalisées." />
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
      {production && prevus.erreur && <Erreur texte={`Horaires prévus indisponibles : ${prevus.erreur}`} />}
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
              const prevu = prevuAffichable(prevuParDate.get(d));
              const activite = couleurActivite(prevu?.activite);
              const horsMois = d.slice(0, 7) !== mois.slice(0, 7);
              const c = couleurEtiquette(p?.etiquette);
              const ouvrable = !!p || !!prevu;
              return (
                <button
                  key={d}
                  disabled={!ouvrable}
                  onClick={() => ouvrable && setDetail(d)}
                  className={`flex min-h-[72px] min-w-0 flex-col items-start gap-1 border-b border-r border-creme-200 p-1 text-left sm:min-h-[112px] sm:p-2 ${horsMois ? "bg-creme-50/60 text-encre-pale" : ""} ${ouvrable ? "hover:bg-creme-50" : ""}`}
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
                  {/* Prévu : couleur de l'activité (ambre clair sans activité) */}
                  {prevu && (
                    <span
                      className="w-full rounded-md px-1 py-0.5 text-[9px] font-bold leading-tight tabular-nums sm:text-[11px]"
                      style={{ background: activite?.fond ?? "#FDEBD3", color: activite?.texte ?? "#7A4508" }}
                      title="Horaire prévu"
                    >
                      <span className="hidden font-semibold opacity-85 sm:inline">Prévu </span>
                      {prevu.prevuArrivee ? heure(prevu.prevuArrivee) : "?"}
                      <span className="sm:hidden">
                        <br />
                      </span>
                      <span className="hidden sm:inline"> – </span>
                      {prevu.prevuSortie ? heure(prevu.prevuSortie) : "?"}
                    </span>
                  )}
                  {/* Réel : heures pointées (jamais sur une date à venir : ce ne serait pas du réel) */}
                  {p?.arrivee &&
                    (production ? (
                      d <= today && (
                      <span className="w-full rounded-md bg-vert-50 px-1 py-0.5 text-[9px] font-bold leading-tight tabular-nums text-vert-700 sm:text-[11px]" title="Heures pointées">
                        <span className="hidden font-semibold opacity-85 sm:inline">Réel </span>
                        {heure(p.arrivee)}
                        <span className="sm:hidden">
                          <br />
                        </span>
                        <span className="hidden sm:inline"> – </span>
                        {p.sortie ? heure(p.sortie) : "…"}
                      </span>
                      )
                    ) : (
                      <span className="hidden text-[11px] text-encre-douce sm:block">
                        {heure(p.arrivee)} – {heure(p.sortie)}
                      </span>
                    ))}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {(legende.length > 0 || production) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {legende.map((e) => (
            <Badge key={e} fond={couleurEtiquette(e).fond} texte={couleurEtiquette(e).texte}>
              {e}
            </Badge>
          ))}
          {production && (
            <>
              {Object.entries(COULEURS_ACTIVITE).map(([nom, couleur]) => (
                <Badge key={nom} fond={couleur.fond} texte={couleur.texte}>
                  Prévu · {nom}
                </Badge>
              ))}
              <Badge fond="#E6F4EA" texte="#1E6B34">
                <Clock3 className="h-3 w-3" aria-hidden /> Réel (pointé)
              </Badge>
            </>
          )}
        </div>
      )}
      <Fenetre ouvert={!!detail} onFermer={() => setDetail(null)} titre={detail ? dateLongue(detail) : ""}>
        {detail && (
          <div className="flex flex-col gap-4 text-sm">
            {production && (
              <div>
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-encre-douce">Prévu</div>
                {prevuDetail ? (
                  <div
                    className="rounded-lg px-3 py-2"
                    style={{
                      background: couleurActivite(prevuDetail.activite)?.fond ?? "#FDEBD3",
                      color: couleurActivite(prevuDetail.activite)?.texte ?? "#7A4508",
                    }}
                  >
                    <div className="text-base font-bold tabular-nums">
                      {prevuDetail.prevuArrivee ? heure(prevuDetail.prevuArrivee) : "?"} – {prevuDetail.prevuSortie ? heure(prevuDetail.prevuSortie) : "?"}
                    </div>
                    <div className="text-xs font-semibold opacity-90">
                      {minutesPrevues(prevuDetail) ? formaterMinutes(minutesPrevues(prevuDetail)) : "Horaire incomplet"}
                      {prevuDetail.activite ? ` · ${prevuDetail.activite}` : ""}
                    </div>
                    {minutesPrevues(prevuDetail) > 0 && prevuDetail.pausePrevue > 0 && (
                      <div className="flex items-center gap-1 text-xs font-semibold opacity-85">
                        <Coffee className="h-3 w-3" aria-hidden />
                        Pause {formaterPause(prevuDetail.pausePrevue)} déduite
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg border-2 border-dashed border-creme-400 px-3 py-2 text-xs font-semibold text-encre-pale">Aucun horaire prévu</div>
                )}
                {jourPrevu?.commentaire.trim() && (
                  <p className="mt-2 whitespace-pre-wrap rounded-md border border-creme-300 bg-creme-50 px-2 py-1 text-xs italic text-encre-moyen">{jourPrevu.commentaire.trim()}</p>
                )}
              </div>
            )}
            {pointage && (
              <div>
                {production && <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-encre-douce">Réel</div>}
                <dl className="grid grid-cols-2 gap-3">
                  {[
                    ["Étiquette", pointage.etiquette ?? "—"],
                    ["Arrivée", heure(pointage.arrivee)],
                    ["Pause", pointage.pause ? `${pointage.pause} min` : "—"],
                    ["Sortie", heure(pointage.sortie)],
                    ["Validation", pointage.validationManager ? "Validé par le manager" : "En attente"],
                  ].map(([l, v]) => (
                    <div key={l}>
                      <dt className="text-xs text-encre-douce">{l}</dt>
                      <dd className="font-medium">{v}</dd>
                    </div>
                  ))}
                  {pointage.commentaireManager && (
                    <div className="col-span-2">
                      <dt className="text-xs text-encre-douce">Commentaire manager</dt>
                      <dd className="whitespace-pre-wrap">{pointage.commentaireManager}</dd>
                    </div>
                  )}
                </dl>
              </div>
            )}
          </div>
        )}
      </Fenetre>
    </>
  );
}
