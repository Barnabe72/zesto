import { useState } from "react";
import { Plus, Send } from "lucide-react";
import { api } from "../api";
import { Badge, Bouton, Carte, Chargement, EnTete, Erreur, TitreSection, useDonnees, useToast, Vide } from "../components/ui";
import { aujourdhuiParis, dateCourte } from "../lib/format";
import { NATURES_CONGES, type DemandeConge } from "@shared/types";

const STATUTS: Record<string, { fond: string; texte: string }> = {
  "Validé": { fond: "#E7EFE3", texte: "#3D5439" },
  "En attente": { fond: "#F8F0D9", texte: "#7A5D18" },
  "Refusé": { fond: "#FBEDEA", texte: "#9C4232" },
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

function Formulaire({ onCree, onAnnuler }: { onCree: (d: DemandeConge) => void; onAnnuler: () => void }) {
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
    <Carte className="p-5">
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
          <Bouton type="button" variant="fantome" onClick={onAnnuler}>Annuler</Bouton>
        </div>
      </form>
    </Carte>
  );
}

export default function Conges() {
  const { data, erreur, chargement, setData } = useDonnees(() => api<DemandeConge[]>("/conges"));
  const [formulaire, setFormulaire] = useState(false);

  return (
    <>
      <EnTete
        titre="Mes congés"
        sousTitre="Posez une demande et suivez sa validation."
        action={!formulaire && <Bouton icone={<Plus className="h-4 w-4" />} onClick={() => setFormulaire(true)}>Nouvelle demande</Bouton>}
      />
      {formulaire && (
        <div className="mb-8">
          <TitreSection>Nouvelle demande</TitreSection>
          <Formulaire onAnnuler={() => setFormulaire(false)} onCree={(d) => { setData((l) => [d, ...(l ?? [])]); setFormulaire(false); }} />
        </div>
      )}
      <TitreSection>Mes demandes</TitreSection>
      {chargement && <Chargement />}
      {erreur && <Erreur texte={erreur} />}
      {data && data.length === 0 && <Vide texte="Vous n'avez encore fait aucune demande." />}
      <div className="space-y-3">
        {data?.map((d) => {
          const s = STATUTS[d.statut ?? ""] ?? STATUTS["En attente"];
          return (
            <Carte key={d.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">{d.nature?.trim() ?? "Congés"}</div>
                  <div className="text-sm text-encre-douce">
                    {d.dateDebut === d.dateFin ? `Le ${dateCourte(d.dateDebut)}` : `Du ${dateCourte(d.dateDebut)} au ${dateCourte(d.dateFin)}`}
                    {d.nombreJours != null && ` · ${d.nombreJours} jour${d.nombreJours > 1 ? "s" : ""}`}
                  </div>
                </div>
                <Badge fond={s.fond} texte={s.texte}>{d.statut ?? "En attente"}</Badge>
              </div>
              {(d.commentaire || d.commentaireManager) && (
                <div className="mt-3 space-y-1.5 text-sm">
                  {d.commentaire && <p><span className="text-encre-douce">Vous : </span>{d.commentaire}</p>}
                  {d.commentaireManager && <p className="rounded-lg bg-creme-100 px-3 py-2"><span className="text-encre-douce">Responsable : </span>{d.commentaireManager}</p>}
                </div>
              )}
            </Carte>
          );
        })}
      </div>
    </>
  );
}
