// Export PDF du planning de production : une feuille « impression » rendue hors écran, capturée en image,
// puis posée en A4 paysage (même principe que l'interface Airtable). Chargé à la demande (bibliothèques lourdes).

import { createRoot } from "react-dom/client";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas-pro";
import { couleurEtiquette, heure, numeroSemaine } from "./format";
import {
  aUnHorairePrevu,
  couleurActivite,
  couleurService,
  COULEURS_ACTIVITE,
  estVerrouille,
  formaterContrat,
  formaterMinutes,
  formaterPause,
  jourMois,
  JOURS_COURTS,
  minutesPrevues,
  minutesSemaine,
} from "./planningProduction";
import type { LignePlanningProduction, PlanningProduction } from "@shared/types";

const LARGEUR = 1400; // largeur de rendu (px) ; ratio proche de l'A4 paysage
const LIGNES_PAR_PAGE = 12;
const POLICE = "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
// Charte « Nuit et ambre »
const NUIT = "#1E2340";
const AMBRE = "#B35A14";
const TRAIT = "#ECE3D6";

type Infos = { semaine: number; periode: string; edite: string; salaries: number; totalEquipe: number; prevusParJour: number[]; jours: string[]; photos: Map<string, string> };

function Feuille({ infos, lignes, page, pages }: { infos: Infos; lignes: LignePlanningProduction[]; page: number; pages: number }) {
  return (
    <div data-page-pdf="" style={{ width: LARGEUR, padding: 20, backgroundColor: "#ffffff", fontFamily: POLICE, color: NUIT, boxSizing: "border-box" }}>
      {/* Bandeau */}
      <div style={{ borderRadius: 16, padding: "16px 22px", marginBottom: 14, color: "#ffffff", backgroundColor: NUIT, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.1 }}>{infos.salaries === 1 ? `Planning de ${lignes[0]?.prenom ?? ''} ${lignes[0]?.nom ?? ''}` : 'Planning Production'}</div>
          <div style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>
            L'atelier du ferment · {infos.salaries} salarié{infos.salaries > 1 ? "s" : ""} · {formaterMinutes(infos.totalEquipe)} prévues cette semaine
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ textAlign: "right", fontSize: 11, opacity: 0.85, lineHeight: 1.4 }}>
            <div>{infos.edite}</div>
            {pages > 1 && (
              <div>
                Page {page + 1}/{pages}
              </div>
            )}
          </div>
          <div style={{ backgroundColor: "#FDEBD3", color: "#7A4508", borderRadius: 10, padding: "10px 16px", fontWeight: 700, fontSize: 15 }}>
            Semaine {infos.semaine} · {infos.periode}
          </div>
        </div>
      </div>

      {/* Grille */}
      <div style={{ borderRadius: 16, overflow: "hidden", border: `1px solid ${TRAIT}` }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: 290 }} />
            {infos.jours.map((d) => (
              <col key={d} />
            ))}
          </colgroup>
          <thead>
            <tr style={{ backgroundColor: "#FBF7F0" }}>
              <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 13, fontWeight: 700, color: "#4A4458" }}>Salarié</th>
              {infos.jours.map((d, i) => (
                <th key={d} style={{ padding: "7px 4px", textAlign: "center", borderTop: `4px solid ${i >= 5 ? "#D8CCBB" : AMBRE}`, backgroundColor: i >= 5 ? "#F4EEE4" : "#FBF7F0" }}>
                  <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.6, color: "#4A4458" }}>{JOURS_COURTS[i].toUpperCase()}</div>
                  <div style={{ fontSize: 11, color: "#6B6577" }}>{jourMois(d)}</div>
                  <div style={{ fontSize: 9, fontWeight: 700, color: infos.prevusParJour[i] ? "#1E6B34" : "#A39C8F", marginTop: 2 }}>
                    {infos.prevusParJour[i]} prévu{infos.prevusParJour[i] > 1 ? "s" : ""}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, r) => {
              const total = minutesSemaine(l);
              const maximum = (l.contratHeures ?? 39) * 60;
              const service = couleurService(l.service);
              const photo = infos.photos.get(l.id);
              return (
                <tr key={l.id} style={{ backgroundColor: r % 2 ? "#FDFAF5" : "#ffffff", borderTop: `1px solid ${TRAIT}` }}>
                  <td style={{ padding: "7px 10px", verticalAlign: "top", borderLeft: `4px solid ${service}` }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 9 }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          flexShrink: 0,
                          borderRadius: "50%",
                          border: `2px solid ${service}`,
                          backgroundColor: "#F4EEE4",
                          backgroundImage: photo ? `url(${photo})` : undefined,
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                          color: "#6B6577",
                          fontSize: 12,
                          fontWeight: 800,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {photo ? "" : `${l.prenom.trim().charAt(0)}${l.nom.trim().charAt(0)}`.toUpperCase()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>
                            {l.prenom} {l.nom}
                          </span>
                          {l.service && <span style={{ padding: "0 7px", borderRadius: 999, fontSize: 9, fontWeight: 700, color: "#ffffff", backgroundColor: service }}>{l.service.trim()}</span>}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, fontSize: 10 }}>
                          <span style={{ color: "#6B6577", whiteSpace: "nowrap" }}>
                            Prévu <b style={{ color: NUIT }}>{formaterMinutes(total)}</b>
                            {l.contratHeures != null && <span> / {formaterContrat(l.contratHeures)}</span>}
                          </span>
                          <div style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: TRAIT, overflow: "hidden" }}>
                            <div style={{ height: "100%", borderRadius: 999, width: `${Math.min(100, (total / maximum) * 100)}%`, backgroundColor: total > maximum ? "#A23B22" : AMBRE }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </td>
                  {l.jours.map((j, i) => {
                    const activite = couleurActivite(j.activite);
                    const prevu = minutesPrevues(j);
                    return (
                      <td key={j.date} style={{ padding: 6, verticalAlign: "top", backgroundColor: i >= 5 ? "rgba(244,238,228,0.5)" : undefined }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          {!j.existe ? (
                            <div style={{ textAlign: "center", color: "#D8CCBB", fontSize: 12, paddingTop: 8 }}>—</div>
                          ) : estVerrouille(j) ? (
                            <div style={{ borderRadius: 8, padding: "8px 6px", fontSize: 11, fontWeight: 700, textAlign: "center", backgroundColor: couleurEtiquette(j.etiquette).fond, color: couleurEtiquette(j.etiquette).texte }}>
                              {j.etiquette}
                            </div>
                          ) : aUnHorairePrevu(j) ? (
                            <div
                              style={{ borderRadius: 8, padding: "6px", textAlign: "center", backgroundColor: activite?.fond ?? "#FDEBD3", color: activite?.texte ?? "#7A4508", borderLeft: `4px solid ${activite ? "rgba(0,0,0,0.25)" : AMBRE}` }}
                            >
                              <div style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.2 }}>
                                {j.prevuArrivee ? heure(j.prevuArrivee) : "?"} – {j.prevuSortie ? heure(j.prevuSortie) : "?"}
                              </div>
                              <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.9 }}>
                                {prevu ? formaterMinutes(prevu) : "incomplet"}
                                {j.activite ? ` · ${j.activite}` : ""}
                              </div>
                              {prevu > 0 && j.pausePrevue > 0 && <div style={{ fontSize: 9, fontWeight: 600, opacity: 0.85 }}>Pause {formaterPause(j.pausePrevue)}</div>}
                            </div>
                          ) : (
                            <div style={{ borderRadius: 8, padding: 6, fontSize: 10, fontWeight: 600, textAlign: "center", color: "#A39C8F", border: `2px dashed ${TRAIT}` }}>Non prévu</div>
                          )}
                          {j.existe && !estVerrouille(j) && j.arrivee && (
                            <div style={{ borderRadius: 999, padding: "1px 6px", fontSize: 10, fontWeight: 700, textAlign: "center", backgroundColor: "#E6F4EA", color: "#1E6B34" }}>
                              Pointé {heure(j.arrivee)} – {j.sortie ? heure(j.sortie) : "…"}
                            </div>
                          )}
                          {j.existe && !estVerrouille(j) && j.commentaire.trim() && (
                            <div style={{ borderRadius: 6, padding: "2px 6px", fontSize: 10, fontStyle: "italic", color: "#4A4458", backgroundColor: "#FDFAF5", border: `1px solid ${TRAIT}`, wordBreak: "break-word" }}>{j.commentaire.trim()}</div>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Légende (dernière page) */}
      {page === pages - 1 && (
        <div style={{ marginTop: 12, padding: "10px 14px", borderRadius: 16, border: `1px solid ${TRAIT}`, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: "#4A4458", marginRight: 2 }}>Activités</span>
          {Object.entries(COULEURS_ACTIVITE).map(([nom, c]) => (
            <span key={nom} style={{ padding: "2px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, backgroundColor: c.fond, color: c.texte }}>
              {nom}
            </span>
          ))}
          <span style={{ padding: "2px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, backgroundColor: "#E6F4EA", color: "#1E6B34" }}>Heures pointées</span>
          <span style={{ padding: "2px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, backgroundColor: "#F4EEE4", color: "#4A4458" }}>Pause déduite du prévu</span>
        </div>
      )}
    </div>
  );
}

/** Photo -> data URL (sinon la capture est refusée par le navigateur) ; null si inaccessible. */
async function enDataUrl(url: string): Promise<string | null> {
  try {
    const arret = new AbortController();
    const minuteur = setTimeout(() => arret.abort(), 5000);
    const reponse = await fetch(url, { signal: arret.signal });
    clearTimeout(minuteur);
    if (!reponse.ok) return null;
    const blob = await reponse.blob();
    return await new Promise<string | null>((resolve) => {
      const lecteur = new FileReader();
      lecteur.onload = () => resolve(typeof lecteur.result === "string" ? lecteur.result : null);
      lecteur.onerror = () => resolve(null);
      lecteur.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function telechargerPdfPlanning(data: PlanningProduction): Promise<void> {
  const photos = new Map<string, string>();
  await Promise.all(
    data.lignes.map(async (l) => {
      const url = l.photoUrl ? await enDataUrl(l.photoUrl) : null;
      if (url) photos.set(l.id, url);
    }),
  );
  const jours = data.lignes[0]?.jours.map((j) => j.date) ?? [];
  const maintenant = new Date();
  const infos: Infos = {
    semaine: numeroSemaine(data.du),
    periode: `${jourMois(data.du)} → ${jourMois(data.au)}/${data.au.slice(0, 4)}`,
    edite: `Édité le ${maintenant.toLocaleDateString("fr-FR")} à ${heure(maintenant.toISOString())}`,
    salaries: data.lignes.length,
    totalEquipe: data.lignes.reduce((t, l) => t + minutesSemaine(l), 0),
    prevusParJour: jours.map((_, i) => data.lignes.filter((l) => minutesPrevues(l.jours[i]) > 0).length),
    jours,
    photos,
  };
  const pages: LignePlanningProduction[][] = [];
  for (let i = 0; i < data.lignes.length; i += LIGNES_PAR_PAGE) pages.push(data.lignes.slice(i, i + LIGNES_PAR_PAGE));

  // Feuille montée hors écran le temps de la capture
  const hote = document.createElement("div");
  hote.setAttribute("data-racine-pdf", "");
  hote.setAttribute("aria-hidden", "true");
  Object.assign(hote.style, { position: "fixed", left: "-100000px", top: "0", width: `${LARGEUR}px`, pointerEvents: "none" });
  document.body.appendChild(hote);
  const racine = createRoot(hote);
  try {
    racine.render(
      <>
        {pages.map((lignes, i) => (
          <Feuille key={i} infos={infos} lignes={lignes} page={i} pages={pages.length} />
        ))}
      </>,
    );
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await document.fonts?.ready;

    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const largeurPage = pdf.internal.pageSize.getWidth();
    const hauteurPage = pdf.internal.pageSize.getHeight();
    const marge = 5;
    const feuilles = Array.from(hote.querySelectorAll<HTMLElement>("[data-page-pdf]"));
    for (let i = 0; i < feuilles.length; i++) {
      const canvas = await html2canvas(feuilles[i], {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
        windowWidth: LARGEUR + 200,
        // La feuille est hors écran : on la ramène à gauche dans la copie capturée
        onclone: (_doc: Document, clone: HTMLElement) => {
          const h = clone.closest("[data-racine-pdf]") as HTMLElement | null;
          if (h) h.style.left = "0px";
        },
      });
      if (i > 0) pdf.addPage();
      const ratio = Math.min((largeurPage - marge * 2) / canvas.width, (hauteurPage - marge * 2) / canvas.height);
      const largeur = canvas.width * ratio;
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", (largeurPage - largeur) / 2, marge, largeur, canvas.height * ratio);
    }
    pdf.save(`Planning_Production_S${infos.semaine}_${data.du}.pdf`);
  } finally {
    racine.unmount();
    hote.remove();
  }
}
