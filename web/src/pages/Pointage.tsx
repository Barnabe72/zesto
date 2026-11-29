// Page Pointage, reprise de l'app Softr (dans l'ordre des blocs) :
// anniversaires, « Ma pointeuse » (groupe Distance), « Mes heures », « Ma semaine » + « Récapitulatif des semaines terminées ».

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, MessageSquare, Check, TrendingUp } from "lucide-react";
import { api } from "../api";
import { aRole, useSession } from "../session";
import { Anniversaires } from "../components/Anniversaires";
import { CadranSemaine, formatHeures, MontantCumul, signe, useHeures } from "../components/Heures";
import { CartePointage, Horloge } from "../components/Pointeuse";
import { Fenetre, useDonnees } from "../components/ui";
import { ajouterJours, aujourdhuiParis, couleurEtiquette, heure, JOURS, jourMoisCourt, LIGNE_ETIQUETTE, lundi, numeroSemaine } from "../lib/format";
import type { Pointage as P, RecapSemaine } from "@shared/types";

const TH = "whitespace-nowrap border-b border-creme-300 px-4 py-3 text-left text-xs font-semibold text-encre-douce";
const TD = "whitespace-nowrap border-b border-creme-200 px-4 py-3.5 text-sm tabular-nums";

function MaPointeuse() {
  const { data, erreur, chargement, setData } = useDonnees(() => api<P[]>("/pointeuse/moi"));
  return (
    <section className="mb-5 flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <span className="text-[13px] font-medium text-encre-douce">Ma pointeuse</span>
        <h1 className="m-0 text-[28px] font-bold leading-[1.2] tracking-[-0.02em]">Pointage</h1>
      </header>
      <div className="carte flex flex-col gap-5 p-6">
        <Horloge />
        {chargement && <p className="m-0 text-sm text-encre-douce">Chargement de votre pointage…</p>}
        {erreur && <p className="m-0 text-sm text-brique-700">Impossible de charger le pointage : {erreur}</p>}
        {data && data.length === 0 && <p className="m-0 text-sm text-encre-douce">Aucun pointage prévu aujourd’hui.</p>}
        {data?.map((p) => (
          <CartePointage key={p.id} p={p} onMaj={(np) => setData((l) => l?.map((x) => (x.id === np.id ? np : x)) ?? null)} />
        ))}
      </div>
    </section>
  );
}

function MesHeures() {
  const { data: heures, chargement, erreur } = useHeures();
  return (
    <section className="grid gap-5 py-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }} aria-label="Mes heures">
      {/* Heures restantes */}
      <div className="carte flex flex-wrap items-center gap-5 p-6">
        <CadranSemaine heures={heures} chargement={chargement} size={168} />
        <div className="flex min-w-[150px] flex-1 flex-col gap-2">
          <h2 className="m-0 text-base font-semibold">Heures restantes</h2>
          {heures && <span className="text-[13px] text-encre-douce">Semaine {heures.semaine}</span>}
          {heures && (heures.objectif ?? 0) > 0 && (
            <>
              <span className="text-sm">
                <b className="font-semibold">{formatHeures(heures.effectue ?? 0)}</b> effectuées
              </span>
              <span className="text-sm">
                <b className="font-semibold">{formatHeures(heures.objectif ?? 0)}</b> prévues
              </span>
            </>
          )}
        </div>
      </div>
      {/* Total des heures majorées */}
      <div className="carte flex flex-col gap-2.5 p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-base font-semibold">Total des heures majorées</h2>
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-accent-50 text-accent-600">
            <TrendingUp size={16} aria-hidden />
          </span>
        </div>
        {heures && (
          <span className="text-[13px] text-encre-douce">
            Arrêté à la semaine {heures.comptee.numero} – {heures.comptee.annee} (du {heures.comptee.du} au {heures.comptee.au})
          </span>
        )}
        {erreur ? (
          <span className="text-sm text-encre-douce">Le total est momentanément indisponible.</span>
        ) : !heures ? (
          <span className="text-sm text-encre-douce">Chargement…</span>
        ) : heures.cumul == null ? (
          <span className="text-sm text-encre-douce">Aucune fiche salarié(e) associée à ce compte.</span>
        ) : (
          <>
            <MontantCumul cumul={heures.cumul} grand />
            <span
              className={`self-start rounded-full px-2.5 py-1 text-xs font-semibold ${heures.cumul < 0 ? "bg-brique-50 text-brique-600" : "bg-accent-50 text-accent-800"}`}
            >
              {heures.cumul < 0 ? "Heures négatives" : "Heures cumulées"}
            </span>
          </>
        )}
        <span className="text-xs leading-normal text-encre-douce">Calculé jusqu’à la semaine précédente : la semaine en cours n’est pas comptée.</span>
      </div>
    </section>
  );
}

function Delta({ seconds, fort }: { seconds: number | null; fort?: boolean }) {
  if (seconds == null) return <span className="text-encre-pale">—</span>;
  const pos = seconds >= 0;
  return (
    <span
      className={`${fort ? "font-bold" : "rounded-full px-2.5 py-[3px] font-semibold"} ${pos ? "text-accent-800" : "text-brique-600"} ${
        fort ? "" : pos ? "bg-accent-50" : "bg-brique-50"
      }`}
    >
      {signe(seconds) + formatHeures(seconds)}
    </span>
  );
}

function MaSemaine() {
  const [debut, setDebut] = useState(() => lundi(aujourdhuiParis()));
  const fin = ajouterJours(debut, 6);
  const today = aujourdhuiParis();
  const { data, erreur, chargement } = useDonnees(() => api<P[]>(`/pointeuse/periode?from=${debut}&to=${fin}`), [debut]);
  const recap = useDonnees(() => api<RecapSemaine[]>("/recaps"));
  const [commentaires, setCommentaires] = useState<P | null>(null);
  const parJour = useMemo(() => JOURS.map((_, i) => data?.find((p) => p.date === ajouterJours(debut, i)) ?? null), [data, debut]);
  const total = parJour.reduce((s, p) => s + (p ? dureeTravaillee(p) : 0), 0);
  const navBouton = "inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-creme-400 bg-white px-3.5 text-[13px] font-semibold text-nuit";

  return (
    <section className="flex flex-col gap-5 pb-8 pt-3" aria-label="Ma semaine">
      {/* Ma semaine */}
      <div className="carte overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-3 pt-5">
          <div className="flex flex-col gap-0.5">
            <h2 className="m-0 text-base font-semibold">Pointeuse · semaine {numeroSemaine(debut)}</h2>
            <span className="text-[13px] text-encre-douce">
              Du {jourMoisCourt(debut)} au {jourMoisCourt(fin)} · total <b className="text-nuit">{formatHeures(total)}</b>
            </span>
          </div>
          <div className="flex gap-2">
            <button type="button" className={navBouton} onClick={() => setDebut(ajouterJours(debut, -7))} aria-label="Semaine précédente">
              <ChevronLeft size={16} /> Précédente
            </button>
            <button type="button" className={navBouton} onClick={() => setDebut(ajouterJours(debut, 7))} aria-label="Semaine suivante">
              Suivante <ChevronRight size={16} />
            </button>
          </div>
        </div>
        {chargement && <p className="m-0 px-6 pb-6 pt-4 text-sm text-encre-douce">Chargement…</p>}
        {erreur && <p className="m-0 px-6 pb-6 pt-4 text-sm text-brique-700">Erreur de chargement des pointages.</p>}
        {data && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse">
              <thead>
                <tr>
                  <th className={TH}>Jour</th>
                  <th className={TH}>Arrivée</th>
                  <th className={TH}>Pause</th>
                  <th className={TH}>Sortie</th>
                  <th className={TH}>Travaillé</th>
                  <th className={TH}>Étiquette</th>
                  <th className={`${TH} text-center`}>Validation</th>
                  <th className={`${TH} text-center`}>Commentaires</th>
                </tr>
              </thead>
              <tbody>
                {JOURS.map((jour, i) => {
                  const p = parJour[i];
                  const date = ajouterJours(debut, i);
                  const estAujourdhui = date === today;
                  const fond = (p?.etiquette && LIGNE_ETIQUETTE[p.etiquette]) || (estAujourdhui ? "#FFF4E6" : undefined);
                  const travaille = p ? dureeTravaillee(p) : 0;
                  const ton = p ? "text-nuit" : "text-encre-pale";
                  return (
                    <tr key={jour} style={{ background: fond }}>
                      <td className={`${TD} font-semibold ${ton}`}>
                        <span className="inline-flex items-center gap-2.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ background: estAujourdhui ? "transparent" : p ? "#B35A14" : "#E5DACB", border: estAujourdhui ? "2px solid #B35A14" : "none" }}
                          />
                          {jour} {Number(date.slice(8))}
                          {estAujourdhui && <span className="text-xs font-semibold text-accent-700">aujourd’hui</span>}
                        </span>
                      </td>
                      <td className={`${TD} ${ton}`}>{p ? heure(p.arrivee) : "—"}</td>
                      <td className={`${TD} ${ton}`}>{p?.pause ? `${p.pause} min` : "—"}</td>
                      <td className={`${TD} ${ton}`}>{p ? heure(p.sortie) : "—"}</td>
                      <td className={`${TD} font-semibold ${ton}`}>{travaille ? formatHeures(travaille) : "—"}</td>
                      <td className={TD}>
                        {p?.etiquette ? (
                          <span className="rounded-full bg-white/75 px-2.5 py-[3px] text-xs font-semibold" style={{ color: couleurEtiquette(p.etiquette).texte }}>
                            {p.etiquette}
                          </span>
                        ) : (
                          <span className="text-encre-pale">—</span>
                        )}
                      </td>
                      <td className={`${TD} text-center`}>
                        {p?.validationManager ? <Check size={18} className="inline text-vert-700" aria-label="Validé par le manager" /> : <span className="text-encre-pale">—</span>}
                      </td>
                      <td className={`${TD} text-center`}>
                        {p ? (
                          <button
                            type="button"
                            onClick={() => setCommentaires(p)}
                            aria-label={`Commentaires du ${jour}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-creme-300 bg-white text-encre-douce"
                          >
                            <MessageSquare size={16} />
                          </button>
                        ) : (
                          <span className="text-encre-pale">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Récapitulatif des semaines terminées */}
      <div className="carte overflow-hidden">
        <div className="flex flex-col gap-0.5 px-6 pb-3 pt-5">
          <h2 className="m-0 text-base font-semibold">Récapitulatif des semaines terminées</h2>
          <span className="text-[13px] text-encre-douce">Les 8 dernières semaines. Les semaines à venir ne sont pas affichées.</span>
        </div>
        {recap.chargement && <p className="m-0 px-6 pb-6 pt-4 text-sm text-encre-douce">Chargement…</p>}
        {recap.erreur && <p className="m-0 px-6 pb-6 pt-4 text-sm text-brique-700">Erreur de chargement du récapitulatif.</p>}
        {recap.data && recap.data.length === 0 && <p className="m-0 px-6 pb-6 pt-4 text-sm text-encre-douce">Aucune semaine terminée pour l’instant.</p>}
        {recap.data && recap.data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr>
                  <th className={TH}>Semaine</th>
                  <th className={TH}>Travaillé</th>
                  <th className={TH}>Prévu</th>
                  <th className={TH}>Écart</th>
                  <th className={TH}>Écart majoré</th>
                </tr>
              </thead>
              <tbody>
                {recap.data.slice(0, 8).map((r) => {
                  // « Date 1er jour de la semaine » est le vendredi : lundi = -4 jours, dimanche = +2
                  const vendredi = r.premierJour;
                  return (
                    <tr key={r.id}>
                      <td className={`${TD} font-semibold`}>
                        Semaine {r.semaine.split("-")[0]}
                        {vendredi && (
                          <span className="block text-xs font-normal text-encre-douce">
                            {jourMoisCourt(ajouterJours(vendredi, -4))} – {jourMoisCourt(ajouterJours(vendredi, 2))}
                          </span>
                        )}
                      </td>
                      <td className={TD}>{r.tempsTravaille != null ? formatHeures(r.tempsTravaille) : "—"}</td>
                      <td className={TD}>{r.heuresTheoriques != null ? formatHeures(r.heuresTheoriques) : "—"}</td>
                      <td className={TD}>
                        <Delta seconds={r.compteurHeures} />
                      </td>
                      <td className={TD}>
                        <Delta seconds={r.compteurMajore} fort />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Fenetre ouvert={!!commentaires} onFermer={() => setCommentaires(null)} titre="Commentaires">
        <div className="space-y-4 py-2">
          {[
            ["Commentaire salarié(e)", commentaires?.commentaireSalarie],
            ["Commentaire manager", commentaires?.commentaireManager],
          ].map(([l, v]) => (
            <div key={l} className="space-y-2">
              <p className="m-0 text-sm font-medium">{l}</p>
              <div className="min-h-[80px] whitespace-pre-wrap rounded-md bg-creme-200 p-3 text-sm">{v || <span className="italic text-encre-douce">Aucun commentaire</span>}</div>
            </div>
          ))}
        </div>
      </Fenetre>
    </section>
  );
}

/** Temps travaillé d'une journée : champ Airtable s'il est fourni, sinon sortie - arrivée - pause. */
function dureeTravaillee(p: P): number {
  if (p.tempsTravaille != null) return p.tempsTravaille;
  if (!p.arrivee || !p.sortie) return 0;
  return Math.max(0, (Date.parse(p.sortie) - Date.parse(p.arrivee)) / 1000 - Number(p.pause || 0) * 60);
}

export default function Pointage() {
  const { me } = useSession();
  return (
    <>
      <Anniversaires variante="pointage" />
      {aRole(me, "distance") && <MaPointeuse />}
      <MesHeures />
      <MaSemaine />
    </>
  );
}
