// Composants d'interface communs : une seule source de style pour tout le portail.

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, X, CheckCircle2, AlertCircle, Inbox } from "lucide-react";

type Variant = "primaire" | "secondaire" | "fantome" | "succes" | "danger" | "nuit" | "pointille";
// Boutons des blocs Softr « Nuit et ambre » : ambre plein, blanc bordé, bleu nuit plein, pointillés crème
const VARIANTS: Record<Variant, string> = {
  primaire: "bg-accent-600 text-white hover:bg-accent-700",
  secondaire: "bg-white text-nuit border border-creme-400 hover:bg-creme-50",
  fantome: "text-encre-douce hover:bg-creme-200",
  succes: "bg-accent-600 text-white hover:bg-accent-700",
  danger: "bg-brique-500 text-white hover:opacity-90",
  nuit: "bg-nuit text-white hover:opacity-90",
  pointille: "border border-dashed border-creme-500 bg-creme-50 text-accent-700 hover:bg-white",
};

export function Bouton({
  variant = "primaire",
  taille = "md",
  chargement,
  icone,
  className = "",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  taille?: "sm" | "md" | "lg";
  chargement?: boolean;
  icone?: ReactNode;
}) {
  const size = taille === "sm" ? "h-10 px-3.5 text-[13px] rounded-[10px]" : taille === "lg" ? "min-h-12 px-5 text-[15px] rounded-xl" : "h-11 px-[18px] text-sm rounded-xl";
  return (
    <button
      {...props}
      disabled={props.disabled || chargement}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${size} ${VARIANTS[variant]} ${className}`}
    >
      {chargement ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icone}
      {children}
    </button>
  );
}

export function Carte({ className = "", children }: { className?: string; children: ReactNode }) {
  return <section className={`carte ${className}`}>{children}</section>;
}

export function Badge({ children, fond, texte, className = "" }: { children: ReactNode; fond?: string; texte?: string; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${fond ? "" : "bg-creme-200 text-encre-moyen"} ${className}`}
      style={fond ? { background: fond, color: texte } : undefined}
    >
      {children}
    </span>
  );
}

/** En-tête de page des blocs Softr : sur-titre 13 px, titre 28 px gras, sous-titre 15 px, icône ambre facultative. */
export function EnTete({
  titre,
  sousTitre,
  surTitre,
  icone,
  action,
}: {
  titre: string;
  sousTitre?: string;
  surTitre?: string;
  icone?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="flex items-center gap-4">
        {icone && <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-accent-50 text-accent-600">{icone}</span>}
        <div className="flex flex-col gap-1">
          {surTitre && <span className="text-[13px] font-medium text-encre-douce">{surTitre}</span>}
          <h1 className="m-0 text-[28px] font-bold leading-[1.2] tracking-[-0.02em]">{titre}</h1>
          {sousTitre && <p className="m-0 text-[15px] text-encre-douce">{sousTitre}</p>}
        </div>
      </div>
      {action}
    </header>
  );
}

export function TitreSection({ icone, children, className = "" }: { icone?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <h2 className={`mb-3 flex items-center gap-2 text-lg font-bold ${className}`}>
      {icone && <span className="text-accent-600">{icone}</span>}
      {children}
    </h2>
  );
}

export function Chargement({ texte = "Chargement…" }: { texte?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-encre-douce" role="status">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> {texte}
    </div>
  );
}

export function Vide({ texte, detail, icone }: { texte: string; detail?: string; icone?: ReactNode }) {
  return (
    <div className="carte flex flex-col items-center justify-center gap-2 px-6 py-9 text-center">
      <span className="text-encre-trait">{icone ?? <Inbox className="h-[30px] w-[30px]" aria-hidden />}</span>
      <p className="m-0 text-[15px] font-semibold">{texte}</p>
      {detail && <p className="m-0 text-sm text-encre-douce">{detail}</p>}
    </div>
  );
}

export function Erreur({ texte }: { texte: string }) {
  return (
    <div className="carte flex items-start gap-2 p-6 text-sm text-brique-700" role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {texte}
    </div>
  );
}

export function Fenetre({
  ouvert,
  onFermer,
  titre,
  children,
  pied,
}: {
  ouvert: boolean;
  onFermer: () => void;
  titre: string;
  children: ReactNode;
  pied?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ouvert && !d.open) d.showModal();
    if (!ouvert && d.open) d.close();
  }, [ouvert]);
  return (
    <dialog
      ref={ref}
      onClose={onFermer}
      onClick={(e) => e.target === ref.current && onFermer()}
      className="m-auto w-[calc(100vw-2rem)] max-w-md rounded-carte bg-white p-0 text-encre shadow-xl backdrop:bg-encre/30 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex items-center justify-between border-b border-creme-200 px-5 py-4">
        <h2 className="text-lg font-semibold">{titre}</h2>
        <button onClick={onFermer} className="rounded-lg p-1.5 text-encre-douce hover:bg-creme-100" aria-label="Fermer">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
      {pied && <div className="flex justify-end gap-2 border-t border-creme-200 px-5 py-3">{pied}</div>}
    </dialog>
  );
}

// --- Notifications à l'écran (toasts) ---
type Toast = { id: number; type: "succes" | "erreur"; texte: string };
const ToastCtx = createContext<(type: Toast["type"], texte: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((type: Toast["type"], texte: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, type, texte }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${t.type === "succes" ? "bg-nuit text-white" : "bg-brique-500 text-white"}`}
          >
            {t.type === "succes" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {t.texte}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// --- Chargement de données ---
export function useDonnees<T>(charger: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const ref = useRef(charger);
  ref.current = charger;
  const recharger = useCallback(async () => {
    try {
      setErreur(null);
      setData(await ref.current());
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, []);
  useEffect(() => {
    setChargement(true);
    void recharger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, erreur, chargement, recharger, setData };
}

export function Avatar({ nom, photo, taille = 56 }: { nom: string; photo?: string | null; taille?: number }) {
  const initiales = nom
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-creme-200 font-semibold text-encre-douce"
      style={{ width: taille, height: taille, fontSize: taille / 2.8 }}
    >
      {photo ? <img src={photo} alt="" className="h-full w-full object-cover" loading="lazy" /> : initiales || "?"}
    </div>
  );
}
