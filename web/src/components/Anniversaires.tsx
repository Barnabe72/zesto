import { Cake, Gift } from "lucide-react";
import { api } from "../api";
import { useDonnees } from "./ui";
import type { Birthday } from "@shared/types";

export function Anniversaires() {
  const { data } = useDonnees(() => api<{ today: Birthday[]; tomorrow: Birthday[] }>("/anniversaires"));
  if (!data || (!data.today.length && !data.tomorrow.length)) return null;
  return (
    <div className="mb-6 space-y-3" aria-label="Anniversaires de l'équipe">
      {data.today.map((p) => (
        <div key={p.id} className="flex items-center gap-4 rounded-carte border border-ambre-500/25 bg-ambre-50 px-5 py-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-ambre-600">
            <Cake className="h-6 w-6" aria-hidden />
          </div>
          <p className="text-base sm:text-lg">
            C'est l'anniversaire de <strong className="font-semibold">{p.name}</strong> !
          </p>
        </div>
      ))}
      {data.tomorrow.map((p) => (
        <div key={p.id} className="flex items-center gap-4 rounded-carte border border-creme-300 bg-white px-5 py-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-creme-100 text-sauge-600">
            <Gift className="h-5 w-5" aria-hidden />
          </div>
          <p>
            Demain, c'est l'anniversaire de <strong className="font-semibold">{p.name}</strong> 🎂
          </p>
        </div>
      ))}
    </div>
  );
}
