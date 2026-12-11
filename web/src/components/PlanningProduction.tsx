// Planning de production de la semaine (lecture seule), repris de l'interface Airtable « Planning Production ».
// Visible par les services Production et Logistique : la grille de l'équipe, et son propre compteur d'heures majorées.
// Téléphone : un jour à la fois ; ordinateur : la grille complète.

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock3, Coffee, Download, Lock } from "lucide-react";
import { api } from "../api";
import { Avatar, Bouton, Chargement, Erreur, Vide, useDonnees, useToast } from "./ui";
import { ajouterJours, aujourdhuiParis, couleurEtiquette, heure, lundi, numeroSemaine } from "../lib/format";
import {
  aUnHorairePrevu,
  couleurActivite,
  couleurService,
  COULEURS_ACTIVITE,
  estVerrouille,
  formaterContrat,
  formaterMinutes,
  formaterPause,
  formaterSecondesSignees,
  jourMois,
  JOURS_COURTS,
  minutesPrevues,
  minutesSemaine,
} from "../lib/planningProduction";
import type { JourPlanningProduction, LignePlanningProduction, PlanningProduction as Donnees } from "@shared/types";

/** Contenu d'une journée : étiquette verrouillée, horaire prévu ou « Non prévu », puis pointé et commentaire. */
function CaseJour({ jour }: { jour: JourPlanningProduction }) {
  if (!jour.existe) return <div className="py-2 text-center text-sm text-encre-pale">—</div>;
  const verrouille = estVerrouille(jour);
  const activite = couleurActivite(jour.activite);
  const prevu = minutesPrevues(jour);
  return (
    <div className="flex flex-col gap-1">
      {verrouille ? (
        <div
          className="flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-center text-xs font-semibold"
          style={{ background: couleurEtiquette(jour.etiquette).fond, color: couleurEtiquette(jour.etiquette).texte }}
        >
          <Lock className="h-3 w-3 shrink-0" aria-hidden />
          {jour.etiquette}
        </div>
      ) : aUnHorairePrevu(jour) ? (
        <div
          className="rounded-lg px-2 py-1.5 text-center"
          style={{
            background: activite?.fond ?? "#FDEBD3",
            color: activite?.texte ?? "#7A4508",
            borderLeft: `4px solid ${activite ? "rgba(0,0,0,0.25)" : "#B35A14"}`,
          }}
        >
          <div className="text-[13px] font-bold leading-tight tabular-nums">
            {jour.prevuArrivee ? heure(jour.prevuArrivee) : "?"} – {jour.prevuSortie ? heure(jour.prevuSortie) : "?"}
          </div>
          <div className="text-[11px] font-semibold opacity-90">
            {prevu ? formaterMinutes(prevu) : "incomplet"}
            {jour.activite ? ` · ${jour.activite}` : ""}
          </div>
          {prevu > 0 && jour.pausePrevue > 0 && (
            <div className="flex items-center justify-center gap-1 text-[10px] font-semibold opacity-85">
              <Coffee className="h-3 w-3" aria-hidden />
              Pause {formaterPause(jour.pausePrevue)}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-lg border-2 border-dashed border-creme-400 px-2 py-1.5 text-center text-[11px] font-semibold text-encre-pale">Non prévu</div>
      )}
      {!verrouille && jour.arrivee && (
        <div className="flex items-center justify-center gap-1 rounded-full bg-vert-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-vert-700" title="Heures pointées">
          <Clock3 className="h-3 w-3" aria-hidden />
          {heure(jour.arrivee)} – {jour.sortie ? heure(jour.sortie) : "…"}
        </div>
      )}
      {!verrouille && jour.commentaire.trim() && (
        <div className="break-words rounded-md border border-creme-300 bg-creme-50 px-2 py-1 text-left text-[11px] italic text-encre-moyen">{jour.commentaire.trim()}</div>
      )}
    </div>
  );
}

/** Identité d'un·e salarié·e : photo, nom, service, contrat, prévu de la semaine (et son compteur majoré, pour soi). */
function Identite({ ligne }: { ligne: LignePlanningProduction }) {
  const total = minutesSemaine(ligne);
  const maximum = (ligne.contratHeures ?? 39) * 60;
  const depasse = total > maximum;
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2.5">
        <Avatar nom={`${ligne.prenom} ${ligne.nom}`} photo={ligne.photoUrl} taille={38} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-semibold leading-tight">
              {ligne.prenom} {ligne.nom}
            </span>
            {ligne.moi && <span className="rounded-full bg-accent-50 px-2 text-[10px] font-bold text-accent-800">Vous</span>}
          </div>
          {ligne.service && (
            <span className="mt-0.5 inline-block rounded-full px-2 text-[10px] font-semibold text-white" style={{ background: couleurService(ligne.service) }}>
              {ligne.service.trim()}
            </span>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
        <span className="rounded-md bg-creme-200 px-2 py-0.5 font-semibold text-encre-moyen" title="Heures hebdomadaires du contrat en cours sur la semaine affichée">
          Contrat <b className="text-encre">{formaterContrat(ligne.contratHeures)}</b>
        </span>
        {ligne.moi && ligne.majore != null && (
          <span
            className={`rounded-md px-2 py-0.5 font-semibold ${ligne.majore < 0 ? "bg-brique-50 text-brique-700" : "bg-vert-50 text-vert-700"}`}
            title="Votre cumul d'heures majorées (visible par vous seul·e)"
          >
            Majoré <b>{formaterSecondesSignees(ligne.majore)}</b>
          </span>
        )}
      </div>
      <div className="mt-1.5">
        <div className="flex justify-between text-[11px]">
          <span className="text-encre-douce">Prévu</span>
          <span className="font-bold">
            {formaterMinutes(total)}
            {ligne.contratHeures != null && <span className="font-medium text-encre-douce"> / {formaterContrat(ligne.contratHeures)}</span>}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-creme-300">
          {/* Brique si le prévu dépasse le contrat */}
          <div className={`h-full rounded-full ${depasse ? "bg-brique-600" : "bg-accent-600"}`} style={{ width: `${Math.min(100, (total / maximum) * 100)}%` }} />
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
  // Téléphone : jour affiché (aujourd'hui si la semaine courante est affichée, sinon lundi)
  const [jourChoisi, setJourChoisi] = useState(() => Math.max(0, jours.indexOf(today)));
  const [export_, setExport] = useState(false);

  const lignes = data?.lignes ?? [];
  const prevusParJour = jours.map((_, i) => lignes.filter((l) => minutesPrevues(l.jours[i]) > 0).length);
  const totalEquipe = lignes.reduce((t, l) => t + minutesSemaine(l), 0);

  function changerSemaine(n: number) {
    const nouveau = n === 0 ? lundi(today) : ajouterJours(debut, n * 7);
    setDebut(nouveau);
    const i = Array.from({ length: 7 }, (_, k) => ajouterJours(nouveau, k)).indexOf(today);
    setJourChoisi(Math.max(0, i));
  }

  async function telechargerPdf() {
    if (!data || export_) return;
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
    <>
      {/* Semaine affichée */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bouton variant="secondaire" taille="sm" onClick={() => changerSemaine(-1)} aria-label="Semaine précédente">
            <ChevronLeft className="h-4 w-4" />
          </Bouton>
          <div className="text-center">
            <div className="text-base font-bold leading-tight">Semaine {numeroSemaine(debut)}</div>
            <div className="text-xs tabular-nums text-encre-douce">
              {jourMois(jours[0])} → {jourMois(jours[6])}
            </div>
          </div>
          <Bouton variant="secondaire" taille="sm" onClick={() => changerSemaine(1)} aria-label="Semaine suivante">
            <ChevronRight className="h-4 w-4" />
          </Bouton>
        </div>
        <div className="flex items-center gap-2">
          {debut !== lundi(today) && (
            <Bouton variant="secondaire" taille="sm" onClick={() => changerSemaine(0)}>
              Aujourd'hui
            </Bouton>
          )}
          <Bouton taille="sm" icone={<Download className="h-4 w-4" />} chargement={export_} disabled={!lignes.length} onClick={telechargerPdf}>
            PDF
          </Bouton>
        </div>
      </div>

      {erreur && <Erreur texte={erreur} />}
      {chargement ? (
        <Chargement />
      ) : !lignes.length ? (
        !erreur && <Vide texte="Aucun salarié à afficher" detail="Le planning de production de cette semaine est vide." />
      ) : (
        <>
          <p className="mb-3 text-sm text-encre-douce">
            {lignes.length} salarié{lignes.length > 1 ? "s" : ""} · {formaterMinutes(totalEquipe)} prévues cette semaine
          </p>

          {/* Téléphone et tablette : un jour à la fois */}
          <div className="lg:hidden">
            <div className="mb-3 grid grid-cols-7 gap-1" role="tablist" aria-label="Jour affiché">
              {jours.map((d, i) => (
                <button
                  key={d}
                  role="tab"
                  aria-selected={i === jourChoisi}
                  onClick={() => setJourChoisi(i)}
                  className={`flex flex-col items-center rounded-xl border py-1.5 text-[11px] font-semibold ${
                    i === jourChoisi ? "border-nuit bg-nuit text-white" : d === today ? "border-accent-500 bg-white text-accent-700" : "border-creme-400 bg-white text-encre"
                  }`}
                >
                  <span className="uppercase">{JOURS_COURTS[i]}</span>
                  <span className="tabular-nums opacity-80">{d.slice(8)}</span>
                  <span className="mt-0.5 text-[10px] font-medium opacity-80">{prevusParJour[i]}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-3">
              {lignes.map((l) => (
                <div key={l.id} className={`carte p-3.5 ${l.moi ? "ring-2 ring-accent-300" : ""}`} style={{ borderLeft: `4px solid ${couleurService(l.service)}` }}>
                  <Identite ligne={l} />
                  <div className="mt-3">
                    <CaseJour jour={l.jours[jourChoisi]} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ordinateur : la grille de la semaine */}
          <div className="carte hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse">
                <thead>
                  <tr className="bg-creme-50">
                    <th className="sticky left-0 z-10 min-w-[220px] bg-creme-50 px-3 py-3 text-left text-[13px] font-bold text-encre-douce">Salarié</th>
                    {jours.map((d, i) => (
                      <th key={d} className={`min-w-[112px] px-2 py-2 text-center ${d === today ? "bg-accent-50" : i >= 5 ? "bg-creme-200/60" : ""}`}>
                        <div className="text-xs font-bold uppercase tracking-wide">{JOURS_COURTS[i]}</div>
                        <div className={`text-xs tabular-nums ${d === today ? "font-bold text-accent-700" : "text-encre-douce"}`}>
                          {jourMois(d)}
                          {d === today ? " · aujourd'hui" : ""}
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold text-encre-douce">
                          {prevusParJour[i]} prévu{prevusParJour[i] > 1 ? "s" : ""}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l, r) => {
                    const fond = l.moi ? "bg-accent-50/40" : r % 2 ? "bg-creme-50/60" : "bg-white";
                    return (
                      <tr key={l.id} className={`border-t border-creme-300 ${fond}`}>
                        <td className={`sticky left-0 z-10 px-3 py-2.5 align-top ${l.moi ? "bg-[#FEF6EA]" : r % 2 ? "bg-[#FCFAF6]" : "bg-white"}`} style={{ borderLeft: `4px solid ${couleurService(l.service)}` }}>
                          <Identite ligne={l} />
                        </td>
                        {l.jours.map((j, i) => (
                          <td key={j.date} className={`px-1.5 py-2 align-top ${j.date === today ? "bg-accent-50/50" : i >= 5 ? "bg-creme-200/30" : ""}`}>
                            <CaseJour jour={j} />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Légende */}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-encre-douce">Activités</span>
            {Object.entries(COULEURS_ACTIVITE).map(([nom, c]) => (
              <span key={nom} className="rounded-full px-2.5 py-0.5 font-bold" style={{ background: c.fond, color: c.texte }}>
                {nom}
              </span>
            ))}
            <span className="flex items-center gap-1 rounded-full bg-vert-50 px-2.5 py-0.5 font-bold text-vert-700">
              <Clock3 className="h-3 w-3" aria-hidden /> Heures pointées
            </span>
            <span className="flex items-center gap-1 rounded-full bg-creme-200 px-2.5 py-0.5 font-bold text-encre-moyen">
              <Coffee className="h-3 w-3" aria-hidden /> Pause déduite du prévu
            </span>
          </div>
        </>
      )}
    </>
  );
}
