// Page « Mes congés », reprise de l'app Softr : formulaire de demande puis le bloc
// « Mes demandes de congés » (design « Nuit et ambre ») avec synthèse, filtres et liste.

import { useMemo, useState } from "react";
import { Send, Sun, Clock, CheckCircle2, XCircle, CalendarRange, MessageSquare } from "lucide-react";
import { api } from "../api";
import { Bouton, Erreur, useDonnees, useToast, Vide } from "../components/ui";
import { aujourdhuiParis } from "../lib/format";
import { NATURES_CONGES, type DemandeConge } from "@shared/types";

const STATUTS = {
  "En attente": { fond: "#FDEBD3", texte: "#7A4508", Icone: Clock },
  "Validé": { fond: "#E6F4EA", texte: "#1E6B34", Icone: CheckCircle2 },
  "Refusé": { fond: "#FCE8E3", texte: "#A23B22", Icone: XCircle },
} as const;
type Statut = keyof typeof STATUTS;
const NATURES: Record<string, [string, string]> = {
  "Congés payés": ["#E8EAF3", "#2A3160"],
  RTT: ["#E0F2FE", "#075985"],
  "Récupération": ["#CCFBF1", "#115E59"],
  "Congés sans solde": ["#F4EEE4", "#4A4458"],
  "Congés exceptionnelle": ["#FEF9C3", "#854D0E"],
};

/** Jours ouvrés (lundi-vendredi) entre deux dates incluses — simple aide à la saisie. */
function joursOuvres(debut: string, fin: string) {
  if (!debut || !fin || fin < debut) return 0;
  let n = 0;
  for (let d = new Date(debut + "T12:00:00Z"); d <= new Date(fin + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1)) {
    const j = d.getUTCDay();
    if (j !== 0 && j !== 6) n++;
  }
  return n;
}

const versDate = (s: string | null) => (s ? new Date(s.slice(0, 10) + "T12:00:00Z") : null);
const fmt = (d: Date, annee: boolean) =>
  d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}), timeZone: "UTC" });
function periode(a: Date | null, b: Date | null) {
  if (!a) return "Dates à préciser";
  if (!b || a.getTime() === b.getTime()) return "Le " + fmt(a, true);
  return "Du " + fmt(a, a.getUTCFullYear() !== b.getUTCFullYear()) + " au " + fmt(b, true);
}
// Statut « En attente » si le responsable n'a pas encore répondu
const statutDe = (d: DemandeConge): Statut => ((d.statut?.trim() || "En attente") as Statut);

function Formulaire({ onCree }: { onCree: (d: DemandeConge) => void }) {
  const toast = useToast();
  const [f, setF] = useState({ dateDebut: aujourdhuiParis(), dateFin: aujourdhuiParis(), nature: NATURES_CONGES[0] as string, commentaire: "", nombreJours: "" });
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const suggestion = joursOuvres(f.dateDebut, f.dateFin);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    try {
      const d = await api<DemandeConge>("/conges", { json: { ...f, nombreJours: f.nombreJours === "" ? suggestion : Number(f.nombreJours) } });
      onCree(d);
      toast("succes", "Demande envoyée à votre responsable");
      setF((x) => ({ ...x, commentaire: "", nombreJours: "" }));
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="carte p-6">
      <h2 className="m-0 mb-4 text-base font-semibold">Poser un congé</h2>
      <form onSubmit={envoyer} className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="etiquette-champ" htmlFor="debut">Date de début</label>
          <input id="debut" type="date" required className="champ" value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value, dateFin: e.target.value > f.dateFin ? e.target.value : f.dateFin })} />
        </div>
        <div>
          <label className="etiquette-champ" htmlFor="fin">Date de fin</label>
          <input id="fin" type="date" required min={f.dateDebut} className="champ" value={f.dateFin} onChange={(e) => setF({ ...f, dateFin: e.target.value })} />
        </div>
        <div>
          <label className="etiquette-champ" htmlFor="nature">Nature des congés</label>
          <select id="nature" className="champ" value={f.nature} onChange={(e) => setF({ ...f, nature: e.target.value })}>
            {NATURES_CONGES.map((n) => (
              <option key={n} value={n}>{n.trim()}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="etiquette-champ" htmlFor="jours">Nombre de jours posés</label>
          <input id="jours" type="number" min={0} step={0.5} className="champ" placeholder={`${suggestion} (jours ouvrés)`} value={f.nombreJours} onChange={(e) => setF({ ...f, nombreJours: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className="etiquette-champ" htmlFor="commentaire">Commentaire</label>
          <textarea id="commentaire" rows={3} className="champ" placeholder="Facultatif" value={f.commentaire} onChange={(e) => setF({ ...f, commentaire: e.target.value })} />
        </div>
        {erreur && <div className="sm:col-span-2"><Erreur texte={erreur} /></div>}
        <div className="flex gap-2 sm:col-span-2">
          <Bouton type="submit" chargement={envoi} icone={<Send className="h-4 w-4" />}>Envoyer la demande</Bouton>
        </div>
      </form>
    </div>
  );
}

export default function Conges() {
  const { data, erreur, chargement, setData } = useDonnees(() => api<DemandeConge[]>("/conges"));
  const [filtre, setFiltre] = useState<"Toutes" | Statut>("Toutes");
  const [limite, setLimite] = useState(10);

  const items = useMemo(
    () =>
      (data ?? [])
        .map((d) => ({ ...d, debut: versDate(d.dateDebut), fin: versDate(d.dateFin), st: statutDe(d), nat: d.nature?.trim() || "Congé" }))
        .sort((a, b) => (b.debut?.getTime() ?? 0) - (a.debut?.getTime() ?? 0)),
    [data],
  );
  const annee = new Date().getFullYear();
  const compte = items.reduce<Record<string, number>>((acc, it) => ((acc[it.st] = (acc[it.st] ?? 0) + 1), acc), {});
  const joursValides = items.filter((it) => it.st === "Validé" && it.debut?.getUTCFullYear() === annee).reduce((s, it) => s + (it.nombreJours ?? 0), 0);
  const affiches = filtre === "Toutes" ? items : items.filter((it) => it.st === filtre);
  const libelle = (f: string) => (f === "Validé" ? "Validées" : f === "Refusé" ? "Refusées" : f);
  const pret = !!data;

  return (
    <div className="flex flex-col gap-5">
      <Formulaire onCree={(d) => setData((l) => [d, ...(l ?? [])])} />

      <section className="flex flex-col gap-5 pb-10 pt-4" aria-label="Mes demandes de congés">
        <h2 className="m-0 text-[22px] font-bold tracking-[-0.01em]">Mes demandes de congés</h2>

        {/* Synthèse */}
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          {[
            { label: "En attente", valeur: compte["En attente"] ?? 0, ...STATUTS["En attente"] },
            { label: "Validées", valeur: compte["Validé"] ?? 0, ...STATUTS["Validé"] },
            { label: "Refusées", valeur: compte["Refusé"] ?? 0, ...STATUTS["Refusé"] },
            { label: `Jours validés en ${annee}`, valeur: joursValides, fond: "#FDEBD3", texte: "#B35A14", Icone: Sun },
          ].map((t) => (
            <div key={t.label} className="carte flex items-center gap-3 p-4">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ background: t.fond, color: t.texte }}>
                <t.Icone size={20} aria-hidden />
              </span>
              <span className="flex flex-col">
                <span className="text-[22px] font-bold leading-[1.1]">{pret ? t.valeur : "…"}</span>
                <span className="text-[13px] text-encre-douce">{t.label}</span>
              </span>
            </div>
          ))}
        </div>

        {/* Filtres */}
        <div role="group" aria-label="Filtrer par statut" className="flex flex-wrap gap-2">
          {(["Toutes", "En attente", "Validé", "Refusé"] as const).map((f) => (
            <button
              key={f}
              type="button"
              className="filtre"
              aria-pressed={filtre === f}
              onClick={() => {
                setFiltre(f);
                setLimite(10);
              }}
            >
              {libelle(f)} <span className="font-medium opacity-70">{f === "Toutes" ? items.length : compte[f] ?? 0}</span>
            </button>
          ))}
        </div>

        {chargement && <div className="carte p-6 text-sm text-encre-douce">Chargement de vos demandes…</div>}
        {erreur && <Erreur texte="Vos demandes n'ont pas pu être chargées. Réessayez dans un instant." />}
        {pret && affiches.length === 0 && (
          <Vide
            texte={items.length === 0 ? "Aucune demande pour l'instant" : "Aucune demande dans cette catégorie"}
            detail={items.length === 0 ? "Utilisez le formulaire pour poser un congé, un RTT ou une récupération." : undefined}
          />
        )}
        {pret && affiches.length > 0 && (
          <div className="carte overflow-hidden">
            {affiches.slice(0, limite).map((it, i) => {
              const S = STATUTS[it.st] ?? STATUTS["En attente"];
              const [nf, nt] = NATURES[it.nat] ?? ["#F4EEE4", "#4A4458"];
              return (
                <article key={it.id} className={`flex flex-wrap items-start gap-4 px-5 py-[18px] ${i ? "border-t border-creme-200" : ""}`}>
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl" style={{ background: nf, color: nt }}>
                    <CalendarRange size={20} aria-hidden />
                  </span>
                  <div className="flex min-w-0 flex-col gap-1.5" style={{ flex: "1 1 260px" }}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-bold">{it.nat}</span>
                      {it.nombreJours != null && (
                        <span className="text-[13px] text-encre-douce">
                          · {it.nombreJours} jour{it.nombreJours > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    <span className="text-sm text-encre-moyen">{periode(it.debut, it.fin)}</span>
                    {it.commentaire && (
                      <span className="flex gap-1.5 text-[13px] text-encre-douce">
                        <MessageSquare size={14} className="mt-0.5 flex-none" aria-hidden />
                        {it.commentaire}
                      </span>
                    )}
                    {it.commentaireManager && (
                      <div className="mt-1 rounded-[10px] bg-creme px-3 py-2.5 text-[13px] text-encre-moyen">
                        <b className="font-semibold text-nuit">Réponse du responsable : </b>
                        {it.commentaireManager}
                      </div>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold" style={{ background: S.fond, color: S.texte }}>
                    <S.Icone size={15} aria-hidden />
                    {it.st}
                  </span>
                </article>
              );
            })}
          </div>
        )}
        {pret && affiches.length > limite && (
          <button
            type="button"
            onClick={() => setLimite(limite + 10)}
            className="h-11 self-center rounded-xl border border-creme-400 bg-white px-5 text-sm font-semibold text-nuit"
          >
            Voir plus ({affiches.length - limite} restantes)
          </button>
        )}
      </section>
    </div>
  );
}
