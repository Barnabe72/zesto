import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, MessageSquare, Timer, CalendarRange, CheckCircle2, Tablet } from "lucide-react";
import { api } from "../api";
import { aRole, useSession } from "../session";
import { Anniversaires } from "../components/Anniversaires";
import { CartePointage, Horloge } from "../components/Pointeuse";
import { Badge, Bouton, Carte, Chargement, EnTete, Erreur, Fenetre, TitreSection, useDonnees, Vide } from "../components/ui";
import { ajouterJours, aujourdhuiParis, couleurEtiquette, dateCourte, duree, heure, JOURS, lundi, numeroSemaine } from "../lib/format";
import type { Employee, Pointage as P, RecapSemaine } from "@shared/types";

function MonPointageDuJour() {
  const { data, erreur, chargement, setData } = useDonnees(() => api<P[]>("/pointeuse/moi"));
  return (
    <section className="mb-8">
      <div className="mb-4">
        <Horloge />
      </div>
      {chargement && <Chargement />}
      {erreur && <Erreur texte={erreur} />}
      {data && data.length === 0 && <Vide texte="Aucun pointage prévu pour vous aujourd'hui." />}
      <div className="space-y-3">
        {data?.map((p) => (
          <CartePointage key={p.id} p={p} grande onMaj={(np) => setData((l) => l?.map((x) => (x.id === np.id ? np : x)) ?? null)} />
        ))}
      </div>
    </section>
  );
}

function HeuresMajorees() {
  const { data } = useDonnees(() => api<{ employee: Employee | null }>("/profil"));
  const total = data?.employee?.cumulHeuresMajorees ?? 0;
  const negatif = total < 0;
  return (
    <Carte className="flex flex-wrap items-center gap-4 p-5">
      <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${negatif ? "bg-brique-50 text-brique-600" : "bg-sauge-50 text-sauge-600"}`}>
        <Timer className="h-6 w-6" aria-hidden />
      </div>
      <div>
        <div className="text-sm text-encre-douce">Total des heures majorées</div>
        <div className={`font-titre text-3xl font-semibold tabular-nums ${negatif ? "text-brique-600" : ""}`}>{data ? duree(total) : "…"}</div>
      </div>
      <Badge className="ml-auto" fond={negatif ? "#FBEDEA" : "#EEF3EC"} texte={negatif ? "#9C4232" : "#3D5439"}>
        {negatif ? "Heures négatives" : "Heures cumulées"}
      </Badge>
    </Carte>
  );
}

function Semaine() {
  const [debut, setDebut] = useState(() => lundi(aujourdhuiParis()));
  const fin = ajouterJours(debut, 6);
  const { data, erreur, chargement } = useDonnees(() => api<P[]>(`/pointeuse/periode?from=${debut}&to=${fin}`), [debut]);
  const [commentaires, setCommentaires] = useState<P | null>(null);
  const parJour = useMemo(() => JOURS.map((_, i) => data?.find((p) => p.date === ajouterJours(debut, i)) ?? null), [data, debut]);

  return (
    <section className="mb-8">
      <TitreSection icone={<CalendarRange className="h-5 w-5" />}>Ma semaine</TitreSection>
      <div className="mb-3 flex items-center justify-between gap-2">
        <Bouton variant="secondaire" taille="sm" icone={<ChevronLeft className="h-4 w-4" />} onClick={() => setDebut(ajouterJours(debut, -7))} aria-label="Semaine précédente">
          <span className="hidden sm:inline">Précédente</span>
        </Bouton>
        <div className="text-center">
          <div className="font-medium">Semaine {numeroSemaine(debut)}</div>
          <div className="text-xs text-encre-douce">
            {dateCourte(debut)} – {dateCourte(fin)}
          </div>
        </div>
        <Bouton variant="secondaire" taille="sm" onClick={() => setDebut(ajouterJours(debut, 7))} aria-label="Semaine suivante">
          <span className="hidden sm:inline">Suivante</span>
          <ChevronRight className="h-4 w-4" />
        </Bouton>
      </div>
      {chargement && <Chargement />}
      {erreur && <Erreur texte={erreur} />}
      {data && (
        <div className="space-y-2">
          {JOURS.map((jour, i) => {
            const p = parJour[i];
            const c = couleurEtiquette(p?.etiquette);
            return (
              <div key={jour} className={`carte flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 ${p ? "" : "opacity-60"}`}>
                <div className="w-24 shrink-0">
                  <div className="font-medium">{jour}</div>
                  <div className="text-xs text-encre-douce">{dateCourte(ajouterJours(debut, i)).slice(0, 5)}</div>
                </div>
                {p ? (
                  <>
                    <div className="order-last grid basis-full grid-cols-3 gap-2 text-sm tabular-nums sm:order-none sm:max-w-xs sm:flex-1 sm:basis-auto">
                      <div>
                        <div className="text-xs text-encre-douce">Arrivée</div>
                        {heure(p.arrivee)}
                      </div>
                      <div>
                        <div className="text-xs text-encre-douce">Pause</div>
                        {p.pause ? `${p.pause} min` : "—"}
                      </div>
                      <div>
                        <div className="text-xs text-encre-douce">Sortie</div>
                        {heure(p.sortie)}
                      </div>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      {p.etiquette && (
                        <Badge fond={c.fond} texte={c.texte}>
                          {p.etiquette}
                        </Badge>
                      )}
                      {p.validationManager && (
                        <span className="flex items-center gap-1 text-xs font-medium text-sauge-700" title="Validé par le manager">
                          <CheckCircle2 className="h-4 w-4" /> Validé
                        </span>
                      )}
                      <button
                        onClick={() => setCommentaires(p)}
                        className={`rounded-lg p-2 hover:bg-creme-100 ${p.commentaireManager || p.commentaireSalarie ? "text-sauge-600" : "text-encre-pale"}`}
                        aria-label={`Commentaires du ${jour}`}
                      >
                        <MessageSquare className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                ) : (
                  <span className="text-sm text-encre-douce">Aucun pointage</span>
                )}
              </div>
            );
          })}
        </div>
      )}
      <Fenetre ouvert={!!commentaires} onFermer={() => setCommentaires(null)} titre="Commentaires">
        <div className="space-y-4">
          {[
            ["Commentaire salarié(e)", commentaires?.commentaireSalarie],
            ["Commentaire manager", commentaires?.commentaireManager],
          ].map(([l, v]) => (
            <div key={l}>
              <div className="etiquette-champ">{l}</div>
              <div className="min-h-[64px] whitespace-pre-wrap rounded-xl bg-creme-100 p-3 text-sm">{v || <span className="italic text-encre-pale">Aucun commentaire</span>}</div>
            </div>
          ))}
        </div>
      </Fenetre>
    </section>
  );
}

function Recapitulatifs() {
  const { data, erreur, chargement } = useDonnees(() => api<RecapSemaine[]>("/recaps"));
  return (
    <section>
      <TitreSection>Récapitulatif par semaine</TitreSection>
      {chargement && <Chargement />}
      {erreur && <Erreur texte={erreur} />}
      {data && data.length === 0 && <Vide texte="Aucun récapitulatif disponible." />}
      <div className="grid gap-3 sm:grid-cols-2">
        {data?.map((r) => (
          <Carte key={r.id} className="p-4">
            <div className="mb-3 flex items-baseline justify-between">
              <span className="font-semibold">{r.semaine || "Semaine"}</span>
              <span className="text-xs text-encre-douce">{r.premierJour ? `du ${dateCourte(r.premierJour)}` : ""}</span>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {[
                ["Temps travaillé", duree(r.tempsTravaille)],
                ["Théorique", duree(r.heuresTheoriques)],
                ["Compteur", duree(r.compteurHeures)],
                ["Compteur majoré", duree(r.compteurMajore)],
                ...(r.heuresNuit ? [["Heures de nuit", duree(r.heuresNuit)]] : []),
              ].map(([l, v]) => (
                <div key={l}>
                  <dt className="text-xs text-encre-douce">{l}</dt>
                  <dd className="font-medium tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            {r.majorationParTranche && <p className="mt-3 rounded-lg bg-creme-100 px-3 py-2 text-xs">{r.majorationParTranche}</p>}
            {r.commentaire && <p className="mt-2 text-sm text-encre-douce">{r.commentaire}</p>}
          </Carte>
        ))}
      </div>
    </section>
  );
}

export default function Pointage() {
  const { me } = useSession();
  return (
    <>
      <EnTete titre="Pointage" sousTitre="Votre pointage du jour, votre semaine et vos compteurs." />
      <Anniversaires />
      {aRole(me, "distance") ? (
        <MonPointageDuJour />
      ) : (
        <div className="mb-8 flex items-start gap-3 rounded-carte border border-creme-300 bg-white px-5 py-4">
          <Tablet className="mt-0.5 h-5 w-5 shrink-0 text-sauge-600" aria-hidden />
          <div>
            <p className="font-medium">Votre pointage se fait sur la tablette de l'atelier.</p>
            <p className="mt-0.5 text-sm text-encre-douce">
              Arrivée, pause et sortie se valident sur la pointeuse partagée. Retrouvez ici votre semaine et vos compteurs.
            </p>
          </div>
        </div>
      )}
      <div className="mb-8">
        <HeuresMajorees />
      </div>
      <Semaine />
      <Recapitulatifs />
    </>
  );
}
