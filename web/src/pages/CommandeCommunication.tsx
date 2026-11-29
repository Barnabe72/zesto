// Reprise de la page Softr : cartes du stock + formulaire de mouvement + liste des mouvements.

import { useState } from "react";
import { ImageOff, Send } from "lucide-react";
import { api } from "../api";
import { Badge, Bouton, Carte, Chargement, EnTete, Erreur, TitreSection, useDonnees, useToast, Vide } from "../components/ui";
import { dateCourte } from "../lib/format";
import { STATUTS_MOUVEMENT, type ArticleStock, type Mouvement } from "@shared/types";

const COULEUR_STATUT: Record<string, { fond: string; texte: string }> = {
  "A commander": { fond: "#E1ECF7", texte: "#2F5C86" },
  "En livraison": { fond: "#E1F1F2", texte: "#2E6A6E" },
  "Entré": { fond: "#E7EFE3", texte: "#3D5439" },
  "Sortie": { fond: "#FBEDEA", texte: "#9C4232" },
};

export default function CommandeCommunication() {
  const toast = useToast();
  const articles = useDonnees(() => api<ArticleStock[]>("/stock/articles"));
  const mouvements = useDonnees(() => api<Mouvement[]>("/stock/mouvements"));
  const [f, setF] = useState({ articleId: "", nombre: "1", statut: "A commander" });
  const [envoi, setEnvoi] = useState(false);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    try {
      const m = await api<Mouvement>("/stock/mouvements", { json: { ...f, nombre: Number(f.nombre) } });
      mouvements.setData((l) => [m, ...(l ?? [])]);
      toast("succes", "Demande enregistrée");
      setF({ ...f, nombre: "1" });
      void articles.recharger();
    } catch (err) {
      toast("erreur", (err as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <>
      <EnTete titre="Commande communication" sousTitre="Supports disponibles et demandes de commande." />

      <TitreSection>Stock</TitreSection>
      {articles.chargement && <Chargement />}
      {articles.erreur && <Erreur texte={articles.erreur} />}
      {articles.data?.length === 0 && <Vide texte="Aucun article en stock." />}
      <div className="mb-8 grid gap-3 sm:grid-cols-2">
        {articles.data?.map((a) => {
          const bas = a.stockActuel != null && a.seuilCritique != null && a.stockActuel <= a.seuilCritique;
          return (
            <Carte key={a.id} className="flex gap-4 p-3">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-creme-100 text-encre-pale">
                {a.imageUrl ? <img src={a.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" /> : <ImageOff className="h-6 w-6" />}
              </div>
              <div className="min-w-0 flex-1 py-0.5">
                <div className="font-semibold">{a.nom}</div>
                {a.notes && <div className="truncate text-sm text-encre-douce">{a.notes}</div>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge fond={bas ? "#FBEDEA" : "#E7EFE3"} texte={bas ? "#9C4232" : "#3D5439"}>Stock : {a.stockActuel ?? "—"}</Badge>
                  {a.statutCommande && <Badge>{a.statutCommande}</Badge>}
                </div>
              </div>
            </Carte>
          );
        })}
      </div>

      <TitreSection>Nouvelle demande</TitreSection>
      <Carte className="mb-8 p-5">
        <form onSubmit={envoyer} className="grid gap-4 sm:grid-cols-[2fr_1fr_1.3fr_auto] sm:items-end">
          <div>
            <label className="etiquette-champ" htmlFor="article">Article</label>
            <select id="article" required className="champ" value={f.articleId} onChange={(e) => setF({ ...f, articleId: e.target.value })}>
              <option value="">Choisir…</option>
              {articles.data?.map((a) => (
                <option key={a.id} value={a.id}>{a.nom}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiquette-champ" htmlFor="nombre">Quantité</label>
            <input id="nombre" type="number" min={1} required className="champ" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          </div>
          <div>
            <label className="etiquette-champ" htmlFor="statut">Type</label>
            <select id="statut" className="champ" value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })}>
              {STATUTS_MOUVEMENT.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <Bouton type="submit" chargement={envoi} icone={<Send className="h-4 w-4" />}>Envoyer</Bouton>
        </form>
      </Carte>

      <TitreSection>Mouvements</TitreSection>
      {mouvements.chargement && <Chargement />}
      {mouvements.erreur && <Erreur texte={mouvements.erreur} />}
      {mouvements.data?.length === 0 && <Vide texte="Aucun mouvement." />}
      <div className="carte divide-y divide-creme-200 overflow-hidden">
        {mouvements.data?.map((m) => {
          const c = COULEUR_STATUT[m.statut ?? ""];
          return (
            <div key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{m.article ?? m.nom}</div>
                <div className="text-xs text-encre-douce">{dateCourte(m.dateCreation)}</div>
              </div>
              <span className="font-semibold tabular-nums">× {m.nombre ?? "—"}</span>
              {m.statut && <Badge fond={c?.fond} texte={c?.texte}>{m.statut}</Badge>}
            </div>
          );
        })}
      </div>
    </>
  );
}
