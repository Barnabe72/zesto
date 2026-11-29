// « Notes internes » : reprise du bloc Softr « Communications d'entreprise » (design « Nuit et ambre »)
// — à la une, filtres par type, recherche, liste par mois (3 mois puis « Voir les mois précédents »).

import { useMemo, useState, type ComponentType } from "react";
import { Megaphone, FileText, Newspaper, Users, MessageSquare, ExternalLink, Search, ChevronDown, Paperclip, Inbox } from "lucide-react";
import { api } from "../api";
import { useDonnees } from "../components/ui";
import type { Communication as C } from "@shared/types";

type Style = { fond: string; texte: string; Icone: ComponentType<{ size?: number; "aria-hidden"?: boolean }> };
const TYPES: Record<string, Style> = {
  "TOP 15": { fond: "#FDEBD3", texte: "#7A4508", Icone: FileText },
  Newsletter: { fond: "#E8EAF3", texte: "#2A3160", Icone: Newspaper },
  "Note RH": { fond: "#E6F4EA", texte: "#1E6B34", Icone: Users },
  Message: { fond: "#FCE8E3", texte: "#A23B22", Icone: MessageSquare },
};
const AUTRE: Style = { fond: "#F4EEE4", texte: "#4A4458", Icone: FileText };
const MOIS_AFFICHES = 3;

// Type : champ « Type » s'il est rempli, sinon déduit du début du nom (« TOP 15 - … »)
function typeDe(c: C) {
  const t = c.type?.trim();
  if (t) return t;
  const n = c.nom.toLowerCase();
  if (n.startsWith("top")) return "TOP 15";
  if (n.startsWith("newsletter")) return "Newsletter";
  if (n.startsWith("note")) return "Note RH";
  return "Message";
}
const versDate = (s: string | null) => (s ? new Date(s.slice(0, 10) + "T12:00:00Z") : null);
const fmtJour = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtMois = (d: Date) => {
  const s = d.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const fmtTaille = (o?: number | null) =>
  !o ? "" : o > 1048576 ? (o / 1048576).toFixed(1).replace(".", ",") + " Mo" : Math.max(1, Math.round(o / 1024)) + " Ko";
// Retire l'intitulé « Résumé concis » en tête de résumé et les lignes vides en trop
const nettoyer = (t: string) =>
  t.replace(/^\s*\**\s*résumé( concis)?\s*\**\s*:?\s*\n+/i, "").replace(/\n{3,}/g, "\n\n").trim();

function BadgeType({ type, sombre }: { type: string; sombre?: boolean }) {
  const t = TYPES[type] ?? AUTRE;
  return (
    <span
      className="whitespace-nowrap rounded-full px-2.5 py-[3px] text-xs font-semibold"
      style={{ background: sombre ? "rgba(255,255,255,0.14)" : t.fond, color: sombre ? "#FFFFFF" : t.texte }}
    >
      {type}
    </span>
  );
}

function BoutonDocument({ f, i, principal }: { f: C["pieces"][number]; i: number; principal?: boolean }) {
  const nom = f.filename || `Document ${i + 1}`;
  const taille = fmtTaille(f.size);
  return (
    <a
      href={f.url}
      target="_blank"
      rel="noopener noreferrer"
      title={nom}
      className={`inline-flex min-h-10 max-w-full items-center gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold ${
        principal ? "bg-accent-600 text-white" : "border border-creme-400 bg-white text-nuit"
      }`}
    >
      <ExternalLink size={16} className="flex-none" aria-hidden />
      <span className="truncate">{principal ? "Ouvrir le document" : nom}</span>
      {taille && <span className="flex-none font-normal opacity-75">{taille}</span>}
    </a>
  );
}

function Resume({ texte, sombre }: { texte: string; sombre?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  if (!texte) return null;
  const long = texte.length > 220;
  return (
    <div className="flex flex-col gap-1">
      <p
        className={`m-0 whitespace-pre-line text-sm leading-relaxed ${sombre ? "text-nuit-texte" : "text-encre-moyen"}`}
        style={long && !ouvert ? { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } : undefined}
      >
        {texte}
      </p>
      {long && (
        <button type="button" onClick={() => setOuvert(!ouvert)} className={`self-start text-[13px] font-semibold ${sombre ? "text-accent-300" : "text-accent-700"}`}>
          {ouvert ? "Réduire" : "Lire la suite"}
        </button>
      )}
    </div>
  );
}

export default function Communication() {
  const { data, erreur, chargement } = useDonnees(() => api<C[]>("/communications"));
  const [filtre, setFiltre] = useState("Tout");
  const [recherche, setRecherche] = useState("");
  const [moisAffiches, setMoisAffiches] = useState(MOIS_AFFICHES);

  const items = useMemo(
    () =>
      (data ?? [])
        .map((c) => ({ id: c.id, nom: c.nom || "Sans titre", type: typeDe(c), date: versDate(c.datePublication), resume: nettoyer(c.resume || c.message), pieces: c.pieces }))
        .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0)),
    [data],
  );
  const compte = useMemo(() => items.reduce<Record<string, number>>((acc, it) => ((acc[it.type] = (acc[it.type] ?? 0) + 1), acc), {}), [items]);
  const filtres = ["Tout", ...Object.keys(compte).sort((a, b) => compte[b] - compte[a])];
  const filtres_ = useMemo(() => {
    const s = recherche.trim().toLowerCase();
    return items.filter((it) => (filtre === "Tout" || it.type === filtre) && (!s || it.nom.toLowerCase().includes(s) || it.resume.toLowerCase().includes(s)));
  }, [items, filtre, recherche]);
  const une = filtre === "Tout" && !recherche.trim() ? filtres_[0] : null;
  const reste = une ? filtres_.slice(1) : filtres_;
  const mois = useMemo(() => {
    const g: { cle: string; label: string; items: typeof reste }[] = [];
    for (const it of reste) {
      const cle = it.date ? it.date.toISOString().slice(0, 7) : "sans-date";
      let d = g[g.length - 1];
      if (!d || d.cle !== cle) {
        d = { cle, label: it.date ? fmtMois(it.date) : "Sans date", items: [] };
        g.push(d);
      }
      d.items.push(it);
    }
    return g;
  }, [reste]);

  return (
    <section className="flex flex-col gap-6 pb-10" aria-label="Communications d'entreprise">
      <header className="flex items-center gap-4">
        <span className="flex h-[52px] w-[52px] flex-none items-center justify-center rounded-2xl bg-accent-50 text-accent-600">
          <Megaphone size={24} aria-hidden />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="m-0 text-[28px] font-bold leading-[1.2] tracking-[-0.02em]">Communications d'entreprise</h1>
          <p className="m-0 text-[15px] text-encre-douce">Les dernières annonces et documents de l'équipe.</p>
        </div>
      </header>

      {chargement && <div className="carte p-6 text-sm text-encre-douce">Chargement des communications…</div>}
      {erreur && <div className="carte p-6 text-sm text-brique-700">Les communications n'ont pas pu être chargées. Réessayez dans un instant.</div>}

      {data && (
        <>
          {une && (
            <article className="flex flex-wrap items-center gap-6 rounded-[20px] bg-nuit p-7 text-white shadow-une">
              <span className="flex h-16 w-16 flex-none items-center justify-center rounded-[18px] bg-white/10 text-accent-300">
                {(() => {
                  const I = (TYPES[une.type] ?? AUTRE).Icone;
                  return <I size={30} aria-hidden />;
                })()}
              </span>
              <div className="flex min-w-0 flex-col gap-2.5" style={{ flex: "1 1 320px" }}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.06em] text-accent-300">À la une</span>
                  <BadgeType type={une.type} sombre />
                  {une.date && <span className="text-[13px] text-nuit-doux">{fmtJour(une.date)}</span>}
                </div>
                <h2 className="m-0 text-[22px] font-bold leading-[1.3] text-white">{une.nom}</h2>
                <Resume texte={une.resume} sombre />
              </div>
              {une.pieces.length > 0 && (
                <div className="flex flex-col gap-2" style={{ flex: "0 1 auto" }}>
                  {une.pieces.map((f, i) => (
                    <BoutonDocument key={i} f={f} i={i} principal />
                  ))}
                </div>
              )}
            </article>
          )}

          {items.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="group" aria-label="Filtrer par type" className="flex flex-wrap gap-2">
                {filtres.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className="filtre"
                    aria-pressed={filtre === n}
                    onClick={() => {
                      setFiltre(n);
                      setMoisAffiches(MOIS_AFFICHES);
                    }}
                  >
                    {n}
                    <span className="font-medium opacity-70">{n === "Tout" ? items.length : compte[n]}</span>
                  </button>
                ))}
              </div>
              <label className="relative min-w-[200px]" style={{ flex: "0 1 260px" }}>
                <span className="absolute left-3 top-1/2 flex -translate-y-1/2 text-encre-douce">
                  <Search size={16} aria-hidden />
                </span>
                <input
                  type="search"
                  value={recherche}
                  onChange={(e) => {
                    setRecherche(e.target.value);
                    setMoisAffiches(MOIS_AFFICHES);
                  }}
                  placeholder="Rechercher…"
                  aria-label="Rechercher une communication"
                  className="h-10 w-full rounded-[10px] border border-creme-400 bg-white pl-9 pr-3 text-sm text-nuit outline-none"
                />
              </label>
            </div>
          )}

          {filtres_.length === 0 && (
            <div className="carte flex flex-col items-center gap-2.5 p-10 text-center">
              <Inbox size={32} className="text-encre-trait" aria-hidden />
              <p className="m-0 text-[15px] font-semibold">{items.length === 0 ? "Aucune communication pour l'instant" : "Aucun résultat"}</p>
              <p className="m-0 text-sm text-encre-douce">{items.length === 0 ? "Les prochaines annonces apparaîtront ici." : "Essayez un autre mot ou un autre filtre."}</p>
            </div>
          )}

          {mois.slice(0, moisAffiches).map((g) => (
            <div key={g.cle} className="flex flex-col gap-2.5">
              <h3 className="surtitre m-0">{g.label}</h3>
              <div className="carte overflow-hidden">
                {g.items.map((it, i) => {
                  const T = TYPES[it.type] ?? AUTRE;
                  return (
                    <article key={it.id} className={`flex flex-wrap items-center gap-4 px-5 py-4 ${i ? "border-t border-creme-200" : ""}`}>
                      <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl" style={{ background: T.fond, color: T.texte }}>
                        <T.Icone size={20} aria-hidden />
                      </span>
                      <div className="flex min-w-0 flex-col gap-1.5" style={{ flex: "1 1 260px" }}>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="m-0 text-[15px] font-semibold">{it.nom}</h4>
                          <BadgeType type={it.type} />
                        </div>
                        {it.date && <span className="text-[13px] text-encre-douce">Publié le {fmtJour(it.date)}</span>}
                        <Resume texte={it.resume} />
                      </div>
                      {it.pieces.length > 0 ? (
                        <div className="flex max-w-full flex-wrap gap-2" style={{ flex: "0 1 auto" }}>
                          {it.pieces.map((f, idx) => (
                            <BoutonDocument key={idx} f={f} i={idx} />
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[13px] text-encre-pale">
                          <Paperclip size={14} aria-hidden /> Pas de pièce jointe
                        </span>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          ))}

          {mois.length > moisAffiches && (
            <button
              type="button"
              onClick={() => setMoisAffiches(moisAffiches + MOIS_AFFICHES)}
              className="inline-flex h-11 items-center gap-1.5 self-center rounded-xl border border-creme-400 bg-white px-5 text-sm font-semibold text-nuit"
            >
              <ChevronDown size={16} aria-hidden /> Voir les mois précédents
            </button>
          )}
        </>
      )}
    </section>
  );
}
