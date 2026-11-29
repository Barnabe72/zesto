// Anniversaires de l'équipe, repris des blocs Softr :
// - « Anniversaires (tablettes) » en haut de l'Accueil des tablettes (aujourd'hui, demain, sinon le prochain) ;
// - bloc anniversaires de la page Pointage (aujourd'hui et demain, avec un petit mot).

import { Cake, Gift, PartyPopper } from "lucide-react";
import type { ReactNode } from "react";
import { api } from "../api";
import { useDonnees } from "./ui";
import type { Anniversaires as A } from "@shared/types";

function jourFrancais(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(Date.UTC(y, m - 1, d)));
}

function Ligne({ icone, fond, couleur, label, note, children }: { icone: ReactNode; fond: string; couleur: string; label: string; note?: string; children: ReactNode }) {
  return (
    <div className="carte flex items-center gap-4 px-5 py-[18px]">
      <span className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px]" style={{ background: fond, color: couleur }}>
        {icone}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] text-encre-douce">{label}</span>
        <span className="text-base font-semibold text-nuit">{children}</span>
        {note && <span className="text-[13px] text-encre-douce">{note}</span>}
      </div>
    </div>
  );
}

export function Anniversaires({ variante = "tablette" }: { variante?: "tablette" | "pointage" }) {
  const { data } = useDonnees(() => api<A>("/anniversaires"));
  if (!data) return null;
  const prochain = variante === "tablette" ? data.prochain : null;
  if (!data.today.length && !data.tomorrow.length && !prochain) return null;
  const tablette = variante === "tablette";
  return (
    <section className="mb-6 flex flex-col gap-3" aria-label="Anniversaires de l'équipe">
      {data.today.map((p) => (
        <Ligne
          key={p.id}
          icone={<PartyPopper size={24} aria-hidden />}
          fond="#FFF4E0"
          couleur="#B46A00"
          label={tablette ? "Aujourd’hui, c’est l’anniversaire de" : "C’est l’anniversaire de"}
          note={tablette ? undefined : "Toute l’équipe te souhaite un très bel anniversaire !"}
        >
          {p.name}
        </Ligne>
      ))}
      {data.tomorrow.map((p) => (
        <Ligne
          key={p.id}
          icone={<Gift size={24} aria-hidden />}
          fond="#FDEBD3"
          couleur="#B35A14"
          label="Demain, c’est l’anniversaire de"
          note={tablette ? undefined : "Une belle occasion de lui souhaiter une bonne journée demain."}
        >
          {p.name}
        </Ligne>
      ))}
      {prochain && (
        <Ligne icone={<Cake size={24} aria-hidden />} fond="#FFF4E0" couleur="#B46A00" label="Prochain anniversaire dans l’équipe">
          {prochain.noms.join(", ")} · {jourFrancais(prochain.date)}
        </Ligne>
      )}
    </section>
  );
}
