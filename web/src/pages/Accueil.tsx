import { Link } from "react-router-dom";
import { ChevronRight, RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { api } from "../api";
import { aRole, useSession } from "../session";
import { Anniversaires } from "../components/Anniversaires";
import { EncartApp } from "../components/AppMobile";
import { CartePointage, Horloge } from "../components/Pointeuse";
import { Bouton, Chargement, EnTete, Erreur, TitreSection, useDonnees, Vide } from "../components/ui";
import { LIENS } from "../components/Layout";
import type { Pointage } from "@shared/types";

function PointeuseTablette() {
  const { data, erreur, chargement, recharger, setData } = useDonnees(() => api<Pointage[]>("/pointeuse/tablette"));
  // Rafraîchissement automatique (comme Softr : toutes les 30 s et au retour sur l'onglet)
  useEffect(() => {
    const t = setInterval(recharger, 30_000);
    const f = () => document.visibilityState === "visible" && recharger();
    document.addEventListener("visibilitychange", f);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", f);
    };
  }, [recharger]);

  return (
    <section className="mb-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Horloge />
        <Bouton variant="fantome" taille="sm" icone={<RefreshCw className="h-4 w-4" />} onClick={recharger}>
          Actualiser
        </Bouton>
      </div>
      {chargement && <Chargement texte="Chargement des pointages…" />}
      {erreur && <Erreur texte={erreur} />}
      {data && data.length === 0 && <Vide texte="Aucun pointage prévu aujourd'hui pour ces services." />}
      {data && data.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => (
            <CartePointage key={p.id} p={p} onMaj={(np) => setData((list) => list?.map((x) => (x.id === np.id ? { ...np, salarie: x.salarie } : x)) ?? null)} />
          ))}
        </div>
      )}
    </section>
  );
}

export default function Accueil() {
  const { me } = useSession();
  const tablette = aRole(me, "tablette1", "tablette2");
  const raccourcis = aRole(me, "backOffice", "distance");

  return (
    <>
      <EnTete
        titre={tablette && !me?.employeeId ? "Pointeuse" : `Bonjour ${me?.prenom ?? ""}`}
        sousTitre={new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" }).format(new Date())}
      />
      <Anniversaires />
      {!tablette && <EncartApp />}
      {tablette && <PointeuseTablette />}
      {raccourcis && (
        <section>
          <TitreSection>Accès rapides</TitreSection>
          <div className="grid gap-3 sm:grid-cols-2">
            {LIENS.filter((l) => l.to !== "/" && l.to !== "/compte" && (!l.visible || (me && l.visible(me)))).map((l) => (
              <Link key={l.to} to={l.to} className="carte flex items-center gap-3 px-4 py-4 transition hover:border-sauge-500/40 hover:shadow-md">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sauge-50 text-sauge-600">{l.icone}</span>
                <span className="flex-1 font-medium">{l.label}</span>
                <ChevronRight className="h-4 w-4 text-encre-pale" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
