// Carte de pointage du jour (reprise des blocs Softr « pointeuse back-office » et « mon pointage »).
// Enchaînement imposé : arrivée -> pause déjeuner -> sortie. L'heure est posée par le serveur.

import { useEffect, useState } from "react";
import { LogIn, LogOut, Clock3, Check } from "lucide-react";
import { api } from "../api";
import { Avatar, Badge, Bouton, Fenetre, useToast } from "./ui";
import { heure } from "../lib/format";
import { PAUSE_OPTIONS, type Pointage } from "@shared/types";

export function Horloge() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex items-center gap-2.5">
      <Clock3 className="h-6 w-6 text-sauge-600" aria-hidden />
      <span className="font-titre text-3xl font-semibold tabular-nums sm:text-4xl" aria-live="off">
        {new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now)}
      </span>
    </div>
  );
}

export function CartePointage({
  p,
  onMaj,
  grande = false,
}: {
  p: Pointage;
  onMaj: (p: Pointage) => void;
  grande?: boolean;
}) {
  const toast = useToast();
  const [envoi, setEnvoi] = useState<"arrivee" | "sortie" | "pause" | null>(null);
  const [edition, setEdition] = useState(false);
  const [pause, setPause] = useState(p.pause ?? "0");
  const [commentaire, setCommentaire] = useState(p.commentaireSalarie);

  const arrive = !!p.arrivee;
  const parti = !!p.sortie;
  const pauseOk = p.pause != null && p.pause !== "";

  async function action(type: "arrivee" | "sortie") {
    setEnvoi(type);
    try {
      onMaj(await api<Pointage>(`/pointeuse/${p.id}/${type}`, { json: {} }));
      toast("succes", type === "arrivee" ? "Arrivée enregistrée" : "Sortie enregistrée");
    } catch (e) {
      toast("erreur", (e as Error).message);
    } finally {
      setEnvoi(null);
    }
  }

  async function enregistrerPause() {
    setEnvoi("pause");
    try {
      onMaj(await api<Pointage>(`/pointeuse/${p.id}/pause`, { json: { pause, commentaire } }));
      setEdition(false);
      toast("succes", "Pause enregistrée");
    } catch (e) {
      toast("erreur", (e as Error).message);
    } finally {
      setEnvoi(null);
    }
  }

  return (
    <div className={`carte space-y-4 p-4 transition ${grande ? "sm:p-6" : ""} ${parti ? "bg-creme-50 opacity-75" : ""}`}>
      <div className="flex items-center gap-3">
        <Avatar nom={p.salarie || "?"} photo={p.photoUrl} taille={grande ? 64 : 52} />
        <div className="min-w-0">
          <div className={`font-semibold ${grande ? "text-lg" : ""}`}>{p.salarie || "Mon pointage"}</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {p.service && <Badge>{p.service}</Badge>}
            {arrive && !parti && (
              <Badge fond="#E7EFE3" texte="#3D5439">
                <span className="h-1.5 w-1.5 rounded-full bg-sauge-500" /> En poste
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Arrivée", heure(p.arrivee)],
          ["Pause", pauseOk ? `${p.pause} min` : "—"],
          ["Sortie", heure(p.sortie)],
        ].map(([l, v]) => (
          <div key={l} className="rounded-xl bg-creme-100 px-2 py-2.5">
            <div className="text-xs text-encre-douce">{l}</div>
            <div className={`mt-0.5 font-semibold tabular-nums ${grande ? "text-lg" : ""}`}>{v}</div>
          </div>
        ))}
      </div>

      {!arrive && !parti && (
        <Bouton variant="succes" className="w-full" icone={<LogIn className="h-4 w-4" />} chargement={envoi === "arrivee"} onClick={() => action("arrivee")}>
          Valider l'arrivée
        </Bouton>
      )}
      {arrive && !parti && !pauseOk && (
        <Bouton
          variant="secondaire"
          className="w-full"
          icone={<Clock3 className="h-4 w-4" />}
          onClick={() => {
            setPause(p.pause ?? "0");
            setCommentaire(p.commentaireSalarie);
            setEdition(true);
          }}
        >
          Renseigner la pause déjeuner
        </Bouton>
      )}
      {arrive && pauseOk && !parti && (
        <Bouton variant="danger" className="w-full" icone={<LogOut className="h-4 w-4" />} chargement={envoi === "sortie"} onClick={() => action("sortie")}>
          Valider la sortie
        </Bouton>
      )}
      {parti && (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-creme-200/70 py-2.5 text-sm font-medium text-encre-douce">
          <Check className="h-4 w-4" /> Sortie validée
        </div>
      )}

      <Fenetre
        ouvert={edition}
        onFermer={() => setEdition(false)}
        titre="Pause déjeuner"
        pied={
          <>
            <Bouton variant="secondaire" onClick={() => setEdition(false)}>
              Annuler
            </Bouton>
            <Bouton chargement={envoi === "pause"} onClick={enregistrerPause}>
              Valider
            </Bouton>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="etiquette-champ" htmlFor={`pause-${p.id}`}>
              Durée de la pause
            </label>
            <select id={`pause-${p.id}`} className="champ" value={pause} onChange={(e) => setPause(e.target.value)}>
              {PAUSE_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {v} min
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiquette-champ" htmlFor={`com-${p.id}`}>
              Commentaire
            </label>
            <textarea id={`com-${p.id}`} className="champ" rows={3} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Facultatif" />
          </div>
        </div>
      </Fenetre>
    </div>
  );
}
