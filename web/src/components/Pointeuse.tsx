// Pointeuse, reprise des blocs Softr « Ma pointeuse » (Distance) et « Pointeuse back-office » (tablettes).
// Enchaînement imposé : arrivée -> pause déjeuner -> sortie. L'heure est posée par le serveur.

import { useEffect, useState } from "react";
import { LogIn, LogOut, Check, Coffee, UserRound } from "lucide-react";
import { api } from "../api";
import { Bouton, Fenetre, useToast } from "./ui";
import { heure } from "../lib/format";
import { PAUSE_OPTIONS, type Pointage } from "@shared/types";

const fmtHorloge = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const fmtJour = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Horloge en direct : 44 px, heures:minutes:secondes, et le jour en toutes lettres. */
export function Horloge() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex flex-wrap items-baseline gap-3">
      <span className="text-[44px] font-bold leading-[1.1] tracking-[-0.03em] text-nuit tabular-nums" aria-live="off">
        {fmtHorloge.format(now)}
      </span>
      <span className="text-sm text-encre-douce">{majuscule(fmtJour.format(now))}</span>
    </div>
  );
}

function Statut({ enPoste, parti }: { enPoste: boolean; parti: boolean }) {
  if (parti) return <span className="rounded-full bg-creme-200 px-2.5 py-1 text-xs font-semibold text-encre-moyen">Sortie validée</span>;
  if (enPoste) return <span className="rounded-full bg-vert-50 px-2.5 py-1 text-xs font-semibold text-vert-700">En poste</span>;
  return <span className="rounded-full bg-soleil-50 px-2.5 py-1 text-xs font-semibold text-soleil-600">Pas encore pointé</span>;
}

/**
 * Pointage d'une personne pour la journée.
 * `compacte` : disposition en colonne pour la grille des tablettes ; sinon en ligne (Ma pointeuse).
 */
export function CartePointage({ p, onMaj, compacte = false }: { p: Pointage; onMaj: (p: Pointage) => void; compacte?: boolean }) {
  const toast = useToast();
  const [envoi, setEnvoi] = useState<"arrivee" | "sortie" | "pause" | null>(null);
  const [edition, setEdition] = useState(false);
  const [pause, setPause] = useState(p.pause ?? "0");
  const [commentaire, setCommentaire] = useState(p.commentaireSalarie);

  const enPoste = !!p.arrivee;
  const parti = !!p.sortie;
  const pauseOk = p.pause != null && p.pause !== "";

  async function action(type: "arrivee" | "sortie") {
    setEnvoi(type);
    try {
      onMaj(await api<Pointage>(`/pointeuse/${p.id}/${type}`, { json: {} }));
      toast("succes", type === "arrivee" ? "Arrivée enregistrée" : "Sortie enregistrée");
    } catch (e) {
      toast("erreur", (e as Error).message || "Enregistrement non confirmé. Vérifiez le pointage avant de réessayer.");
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
      toast("erreur", (e as Error).message || "Erreur de sauvegarde");
    } finally {
      setEnvoi(null);
    }
  }

  const occupe = envoi !== null;
  return (
    <div className={`flex flex-wrap items-stretch gap-6 ${compacte ? "carte flex-col gap-4 p-5" : ""} ${parti ? "opacity-75" : ""}`}>
      {/* Salarié et compteurs du jour */}
      <div className="flex min-w-0 flex-col gap-4" style={compacte ? undefined : { flex: "999 1 420px" }}>
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 flex-none items-center justify-center overflow-hidden rounded-2xl bg-creme-200">
            {p.photoUrl ? (
              <img src={p.photoUrl} alt="" width={56} height={56} loading="lazy" decoding="async" className="h-full w-full object-cover" />
            ) : (
              <UserRound size={26} className="text-encre-douce" aria-hidden />
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="truncate text-lg font-semibold">{p.salarie || "Mon pointage"}</span>
            <span>
              <Statut enPoste={enPoste} parti={parti} />
            </span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            ["Arrivée", heure(p.arrivee)],
            ["Pause", pauseOk ? `${p.pause} min` : "—"],
            ["Sortie", heure(p.sortie)],
          ].map(([label, valeur]) => (
            <div key={label} className="min-w-0 rounded-xl bg-creme px-3 py-3.5 text-center">
              <div className="text-xs font-medium text-encre-douce">{label}</div>
              <div className="mt-1 text-xl font-bold tabular-nums">{valeur}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex min-w-0 flex-col justify-center gap-2.5" style={compacte ? undefined : { flex: "1 1 260px" }}>
        {!enPoste && !parti && (
          <Bouton taille="lg" className="w-full" icone={<LogIn size={18} />} disabled={occupe} chargement={envoi === "arrivee"} onClick={() => action("arrivee")}>
            Valider {compacte ? "l'arrivée" : "mon arrivée"}
          </Bouton>
        )}
        {enPoste && !parti && !pauseOk && (
          <Bouton
            taille="lg"
            variant="pointille"
            className="w-full"
            icone={<Coffee size={18} />}
            onClick={() => {
              setPause(p.pause || "0");
              setCommentaire(p.commentaireSalarie);
              setEdition(true);
            }}
          >
            Renseigner la pause déjeuner
          </Bouton>
        )}
        {enPoste && pauseOk && !parti && (
          <Bouton taille="lg" variant="nuit" className="w-full" icone={<LogOut size={18} />} disabled={occupe} chargement={envoi === "sortie"} onClick={() => action("sortie")}>
            Valider {compacte ? "la sortie" : "ma sortie"}
          </Bouton>
        )}
        {parti && (
          <div className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-creme-200 text-[15px] font-semibold text-encre-moyen">
            <Check size={18} /> Sortie validée
          </div>
        )}
        {enPoste && !parti && !pauseOk && <p className="m-0 text-center text-xs text-encre-douce">La sortie se valide une fois la pause renseignée.</p>}
      </div>

      <Fenetre
        ouvert={edition}
        onFermer={() => setEdition(false)}
        titre="Renseigner la pause déjeuner"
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
        <div className="space-y-3">
          <div>
            <label className="etiquette-champ" htmlFor={`pause-${p.id}`}>
              Durée de pause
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
            <textarea id={`com-${p.id}`} className="champ" rows={3} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} />
          </div>
        </div>
      </Fenetre>
    </div>
  );
}
