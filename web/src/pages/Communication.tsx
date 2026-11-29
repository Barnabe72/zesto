import { useMemo } from "react";
import { CalendarDays, Download, FileText, Megaphone } from "lucide-react";
import { api } from "../api";
import { Badge, Carte, Chargement, EnTete, Erreur, useDonnees, Vide } from "../components/ui";
import { dateLongue, moisAnnee } from "../lib/format";
import type { Communication as C } from "@shared/types";

export default function Communication() {
  const { data, erreur, chargement } = useDonnees(() => api<C[]>("/communications"));
  const groupes = useMemo(() => {
    const m = new Map<string, C[]>();
    for (const c of data ?? []) {
      const k = c.datePublication?.slice(0, 7) ?? "sans-date";
      m.set(k, [...(m.get(k) ?? []), c]);
    }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [data]);

  return (
    <>
      <EnTete titre="Communication interne" sousTitre="Les dernières annonces et documents importants." />
      {chargement && <Chargement texte="Chargement des communications…" />}
      {erreur && <Erreur texte={erreur} />}
      {data && data.length === 0 && <Vide icone={<Megaphone className="h-8 w-8" />} texte="Aucune communication pour le moment." />}
      <div className="space-y-8">
        {groupes.map(([mois, items]) => (
          <section key={mois}>
            <div className="mb-3 flex items-center gap-2 border-b border-creme-300 pb-2">
              <CalendarDays className="h-5 w-5 text-sauge-600" />
              <h2 className="text-lg capitalize">{mois === "sans-date" ? "Sans date" : moisAnnee(mois + "-01")}</h2>
              <Badge className="ml-auto">{items.length}</Badge>
            </div>
            <div className="space-y-3">
              {items.map((c) => (
                <Carte key={c.id} className="p-4 sm:p-5">
                  <div className="flex gap-4">
                    <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sauge-50 text-sauge-600 sm:flex">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold">{c.nom}</h3>
                        {c.type && <Badge>{c.type}</Badge>}
                        <span className="text-xs text-encre-pale">{dateLongue(c.datePublication)}</span>
                      </div>
                      {c.resume && <p className="whitespace-pre-wrap text-sm leading-relaxed text-encre-douce">{c.resume}</p>}
                      {c.message && <p className="whitespace-pre-wrap text-sm leading-relaxed">{c.message}</p>}
                      {c.pieces.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {c.pieces.map((p, i) => (
                            <a
                              key={i}
                              href={p.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-full items-center gap-2 rounded-lg border border-creme-300 bg-white px-3 py-1.5 text-sm hover:bg-creme-50"
                            >
                              <Download className="h-4 w-4 shrink-0 text-sauge-600" />
                              <span className="truncate">{p.filename}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </Carte>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
