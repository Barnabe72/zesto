// Cadran « Heures restantes » et total des heures majorées, repris des blocs Softr
// « Tableau de bord salarié » (Accueil) et « Mes heures » (page Pointage).

import { useEffect } from "react";
import { api } from "../api";
import { useDonnees } from "./ui";
import type { Heures } from "@shared/types";

/** Secondes -> « 12h 05min » (valeur absolue, comme Softr). */
export function formatHeures(seconds: number) {
  const total = Math.round(Math.abs(seconds) / 60);
  return Math.floor(total / 60) + "h " + String(total % 60).padStart(2, "0") + "min";
}
export const signe = (s: number) => (s > 0 ? "+" : s < 0 ? "−" : "");

/** Heures de la semaine + cumul, rafraîchis toutes les 5 minutes et au retour sur l'onglet. */
export function useHeures() {
  const r = useDonnees(() => api<Heures>("/heures"));
  const { recharger } = r;
  useEffect(() => {
    const refresh = () => document.visibilityState === "visible" && void recharger();
    const t = setInterval(refresh, 300_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [recharger]);
  return r;
}

/** Cadran façon horloge : arc ambre, 12 graduations et un curseur. */
export function ClockGauge({ percent, mainText, subText, size = 176 }: { percent: number; mainText: string; subText: string; size?: number }) {
  const c = 100;
  const r = 84;
  const circ = 2 * Math.PI * r;
  const p = Math.min(100, Math.max(0, percent));
  const a = (p / 100) * 2 * Math.PI;
  return (
    <svg viewBox="0 0 200 200" style={{ width: size, height: size }} className="block flex-none" role="img" aria-label={`${mainText} ${subText}`}>
      <circle cx={c} cy={c} r={r} fill="none" stroke="#ECE3D6" strokeWidth={12} />
      <circle
        cx={c}
        cy={c}
        r={r}
        fill="none"
        stroke="#B35A14"
        strokeWidth={12}
        strokeLinecap="round"
        strokeDasharray={`${(circ * p) / 100} ${circ}`}
        transform={`rotate(-90 ${c} ${c})`}
        style={{ transition: "stroke-dasharray .6s ease" }}
      />
      {Array.from({ length: 12 }, (_, i) => {
        const t = (i / 12) * 2 * Math.PI;
        return (
          <line key={i} x1={c + 66 * Math.sin(t)} y1={c - 66 * Math.cos(t)} x2={c + 72 * Math.sin(t)} y2={c - 72 * Math.cos(t)} stroke="#B3AA9C" strokeWidth={2} strokeLinecap="round" />
        );
      })}
      {p > 0 && p < 100 && <circle cx={c + r * Math.sin(a)} cy={c - r * Math.cos(a)} r={8} fill="#FFFFFF" stroke="#B35A14" strokeWidth={4} />}
      <text x={c} y={c - 2} textAnchor="middle" style={{ fontSize: 21, fontWeight: 700, fill: "#1E2340", fontVariantNumeric: "tabular-nums" }}>
        {mainText}
      </text>
      <text x={c} y={c + 18} textAnchor="middle" style={{ fontSize: 12, fill: "#6B6577" }}>
        {subText}
      </text>
    </svg>
  );
}

/** Cadran de la semaine en cours, ou message s'il n'y a rien. */
export function CadranSemaine({ heures, chargement, size = 176 }: { heures: Heures | null; chargement: boolean; size?: number }) {
  if (chargement && !heures)
    return (
      <div className="flex items-center justify-center text-sm text-encre-douce" style={{ width: size, height: size }}>
        Chargement…
      </div>
    );
  const objectif = heures?.objectif ?? 0;
  if (!heures || !(objectif > 0)) return <p className="m-0 text-sm text-encre-douce">Aucun pointage enregistré pour cette semaine.</p>;
  const effectue = heures.effectue ?? 0;
  const reste = objectif - effectue;
  const fini = reste <= 0;
  return (
    <ClockGauge
      size={size}
      percent={(effectue / objectif) * 100}
      mainText={fini ? (reste < 0 ? "+" + formatHeures(reste) : "0h 00min") : formatHeures(reste)}
      subText={fini ? (reste < 0 ? "heures en plus" : "objectif atteint") : "à faire"}
    />
  );
}

/** Montant du cumul des heures majorées : ambre, ou rouge brique s'il est négatif. */
export function MontantCumul({ cumul, grand = false }: { cumul: number; grand?: boolean }) {
  return (
    <span
      className={`whitespace-nowrap font-bold leading-[1.15] tracking-[-0.02em] tabular-nums ${cumul < 0 ? "text-brique-600" : "text-accent-600"}`}
      style={{ fontSize: grand ? "clamp(28px, 3vw, 40px)" : "clamp(26px, 2.6vw, 36px)" }}
    >
      {signe(cumul) + formatHeures(cumul)}
    </span>
  );
}
