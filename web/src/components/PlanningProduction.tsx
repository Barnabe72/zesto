// « Ma semaine » : mes horaires prévus (planning de production) et mes heures réellement pointées, jour par jour.
// Lecture seule. Réservé aux services Production et Logistique ; chacun ne voit que sa propre semaine.

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock3, Coffee, Download, Lock } from "lucide-react";
import { api } from "../api";
import { Bouton, Chargement, Erreur, Vide, useDonnees, useToast } from "./ui";
import { ajouterJours, aujourdhuiParis, couleurEtiquette, heure, JOURS, lundi, numeroSemaine } from "../lib/format";
import {
  aUnHorairePrevu,
  couleurActivite,
  estVerrouille,
  formaterContrat,
  formaterMinutes,
  formaterPause,
  formaterSecondesSignees,
  jourMois,
  minutesPrevues,
  minutesSemaine,
} from "../lib/planningProduction";
import type { JourPlanningProduction, LignePlanningProduction, PlanningProduction as Donnees } from "@shared/types";

/** Minutes réellement pointées d'une journée (0 tant que la sortie n'est pas pointée). */
function minutesPointees(j: JourPlanningProduction): number {
  if (!j.arrivee || !j.sortie) return 0;
  const m = Math.round((Date.parse(j.sortie) - Date.parse(j.arrivee)) / 60000);
  return m > 0 ? m : 0;
}

/** Une journée : étiquette verrouillée, ou horaire prévu puis heures pointées, et le commentaire de planning. */
function Journee({ jour, libelle, aujourdhui }: { jour: JourPlanningProduction; libelle: string; aujourdhui: boolean }) {
  const verrouille = estVerrouille(jour);
  const activite = couleurActivite(jour.activite);
  const prevu = minutesPrevues(jour);
  return (
    <div className={`flex flex-col gap-2 rounded-xl border bg-white p-3 ${aujourdhui ? "border-accent-500 ring-2 ring-accent-100" : "border-creme-300"}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold">{libelle}</span>
        <span className={`text-xs tabular-nums ${aujourdhui ? "font-bold text-accent-700" : "text-encre-douce"}`}>
          {jourMois(jour.date)}
          {aujourdhui ? " · aujourd'hui" : ""}
        </span>
      </div>
      {!jour.existe ? (
        <div className="py-1 text-sm text-encre-pale">—</div>
      ) : verrouille ? (
        <div
          className="flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-center text-xs font-semibold"
          style={{ background: couleurEtiquette(jour.etiquette).fond, color: couleurEtiquette(jour.etiquette).texte }}
        >
          <Lock className="h-3 w-3 shrink-0" aria-hidden />
          {jour.etiquette}
        </div>
      ) : (
        <>
          {/* Prévu */}
          <div>
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-encre-douce">Prévu</div>
            {aUnHorairePrevu(jour) ? (
              <div
                className="rounded-lg px-2 py-1.5"
                style={{
                  background: activite?.fond ?? "#FDEBD3",
                  color: activite?.texte ?? "#7A4508",
                  borderLeft: `4px solid ${activite ? "rgba(0,0,0,0.25)" : "#B35A14"}`,
                }}
              >
                <div className="text-sm font-bold leading-tight tabular-nums">
                  {jour.prevuArrivee ? heure(jour.prevuArrivee) : "?"} – {jour.prevuSortie ? heure(jour.prevuSortie) : "?"}
                </div>
                <div className="text-[11px] font-semibold opacity-90">
                  {prevu ? formaterMinutes(prevu) : "incomplet"}
                  {jour.activite ? ` · ${jour.activite}` : ""}
                </div>
                {prevu > 0 && jour.pausePrevue > 0 && (
                  <div className="flex items-center gap-1 text-[10px] font-semibold opacity-85">
                    <Coffee className="h-3 w-3" aria-hidden />
                    Pause {formaterPause(jour.pausePrevue)} déduite
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-lg border-2 border-dashed border-creme-400 px-2 py-1.5 text-center text-[11px] font-semibold text-encre-pale">Non prévu</div>
            )}
          </div>
          {/* Réel */}
          <div>
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-encre-douce">Réel</div>
            {jour.arrivee ? (
              <div className="flex items-center gap-1.5 rounded-lg bg-vert-50 px-2 py-1.5 text-sm font-bold tabular-nums text-vert-700">
                <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {heure(jour.arrivee)} – {jour.sortie ? heure(jour.sortie) : "…"}
              </div>
            ) : (
              <div className="rounded-lg bg-creme-100 px-2 py-1.5 text-[11px] font-semibold text-encre-pale">Pas encore pointé</div>
            )}
          </div>
          {jour.commentaire.trim() && (
            <div className="break-words rounded-md border border-creme-300 bg-creme-50 px-2 py-1 text-[11px] italic text-encre-moyen">{jour.commentaire.trim()}</div>
          )}
        </>
      )}
    </div>
  );
}

/** Résumé de la semaine : contrat, heures majorées, prévu par rapport au contrat. */
function Resume({ ligne }: { ligne: LignePlanningProduction }) {
  const total = minutesSemaine(ligne);
  const pointe = ligne.jours.reduce((t, j) => t + minutesPointees(j), 0);
  const maximum = (ligne.contratHeures ?? 39) * 60;
  return (
    <div className="carte mb-3 p-4">
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-md bg-creme-200 px-2.5 py-1 font-semibold text-encre-moyen" title="Heures hebdomadaires de votre contrat sur la semaine affichée">
          Contrat <b className="text-encre">{formaterContrat(ligne.contratHeures)}</b>
        </span>
        {ligne.majore != null && (
          <span className={`rounded-md px-2.5 py-1 font-semibold ${ligne.majore < 0 ? "bg-brique-50 text-brique-700" : "bg-vert-50 text-vert-700"}`} title="Votre cumul d'heures majorées">
            Majoré <b>{formaterSecondesSignees(ligne.majore)}</b>
          </span>
        )}
        {pointe > 0 && (
          <span className="rounded-md bg-vert-50 px-2.5 py-1 font-semibold text-vert-700" title="Amplitude pointée (arrivée → sortie), pauses non déduites">
            Pointé <b>{formaterMinutes(pointe)}</b>
          </span>
        )}
      </div>
      <div className="mt-3">
        <div className="flex justify-between text-xs">
          <span className="text-encre-douce">Prévu cette semaine</span>
          <span className="font-bold">
            {formaterMinutes(total)}
            {ligne.contratHeures != null && <span className="font-medium text-encre-douce"> / {formaterContrat(ligne.contratHeures)}</span>}
          </span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-creme-300">
          {/* Brique si le prévu dépasse le contrat */}
          <div className={`h-full rounded-full ${total > maximum ? "bg-brique-600" : "bg-accent-600"}`} style={{ width: `${Math.min(100, (total / maximum) * 100)}%` }} />
        </div>
      </div>
    </div>
  );
}

export function PlanningProduction() {
  const toast = useToast();
  const today = aujourdhuiParis();
  const [debut, setDebut] = useState(() => lundi(today));
  const { data, erreur, chargement } = useDonnees(() => api<Donnees>(`/planning-production?from=${debut}`), [debut]);
  const jours = useMemo(() => Array.from({ length: 7 }, (_, i) => ajouterJours(debut, i)), [debut]);
  const [export_, setExport] = useState(false);
  const ligne = data?.lignes[0] ?? null;

  async function telechargerPdf() {
    if (!data || !ligne || export_) return;
    setExport(true);
    try {
      // Les bibliothèques PDF ne sont chargées qu'au premier export
      const { telechargerPdfPlanning } = await import("../lib/pdfPlanning");
      await telechargerPdfPlanning(data);
    } catch (e) {
      toast("erreur", "Le PDF n'a pas pu être généré : " + ((e as Error).message || "erreur inconnue"));
    } finally {
      setExport(false);
    }
  }

  return (
    <section aria-label="Ma semaine">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bouton variant="secondaire" taille="sm" onClick={() => setDebut(ajouterJours(debut, -7))} aria-label="Semaine précédente">
            <ChevronLeft className="h-4 w-4" />
          </Bouton>
          <div className="text-center">
            <h2 className="m-0 text-lg font-bold leading-tight">Ma semaine {numeroSemaine(debut)}</h2>
            <div className="text-xs tabular-nums text-encre-douce">
              {jourMois(jours[0])} → {jourMois(jours[6])}
            </div>
          </div>
          <Bouton variant="secondaire" taille="sm" onClick={() => setDebut(ajouterJours(debut, 7))} aria-label="Semaine suivante">
            <ChevronRight className="h-4 w-4" />
          </Bouton>
        </div>
        <div className="flex items-center gap-2">
          {debut !== lundi(today) && (
            <Bouton variant="secondaire" taille="sm" onClick={() => setDebut(lundi(today))}>
              Aujourd'hui
            </Bouton>
          )}
          <Bouton taille="sm" icone={<Download className="h-4 w-4" />} chargement={export_} disabled={!ligne} onClick={telechargerPdf}>
            PDF
          </Bouton>
        </div>
      </div>

      {erreur && <Erreur texte={erreur} />}
      {chargement ? (
        <Chargement />
      ) : !ligne ? (
        !erreur && <Vide texte="Pas de planning cette semaine" detail="Aucun horaire n'est prévu pour vous sur cette semaine." />
      ) : (
        <>
          <Resume ligne={ligne} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {ligne.jours.map((j, i) => (
              <Journee key={j.date} jour={j} libelle={JOURS[i]} aujourdhui={j.date === today} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
