import { AlertTriangle, Briefcase, Building, Calendar, Clock, FileText, Mail, MapPin, Phone, Shield, Star, Timer, UserPlus, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { api } from "../api";
import { useSession } from "../session";
import { Avatar, Badge, Carte, Chargement, EnTete, Erreur, TitreSection, useDonnees, Vide } from "../components/ui";
import { dateLongue, duree, horaire } from "../lib/format";
import type { Contrat, Employee } from "@shared/types";

function Info({ icone, label, valeur, large }: { icone: ReactNode; label: string; valeur: string; large?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl bg-creme-100 px-4 py-3 ${large ? "sm:col-span-2" : ""}`}>
      <span className="shrink-0 text-sauge-600">{icone}</span>
      <div className="min-w-0">
        <div className="text-xs text-encre-douce">{label}</div>
        <div className="truncate font-medium">{valeur}</div>
      </div>
    </div>
  );
}

const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export default function Informations() {
  const { me } = useSession();
  const { data, erreur, chargement } = useDonnees(() => api<{ employee: Employee | null; contrats: Contrat[] }>("/profil"));
  const e = data?.employee;

  return (
    <>
      <EnTete titre="Mon profil & mes contrats" sousTitre="Vos informations personnelles et vos contrats de travail." />
      {chargement && <Chargement />}
      {erreur && <Erreur texte={erreur} />}
      {data && !e && <Vide texte="Aucune fiche salarié(e) associée à ce compte." />}
      {e && (
        <div className="space-y-6">
          <Carte className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-4 bg-sauge-50 px-5 py-5">
              <Avatar nom={`${e.prenom} ${e.nom}`} photo={e.photoUrl} taille={72} />
              <div className="min-w-0 flex-1">
                <h2 className="text-2xl">{`${e.prenom} ${e.nom}`}</h2>
                {e.poste && <div className="mt-1 flex items-center gap-2"><Briefcase className="h-4 w-4 text-sauge-600" />{e.poste.trim()}</div>}
                {e.service && <div className="mt-0.5 flex items-center gap-2 text-sm text-encre-douce"><Building className="h-4 w-4" />Service : {e.service.trim()}</div>}
                <div className="mt-2 flex gap-2">
                  {e.statut && <Badge>{e.statut}</Badge>}
                  {e.anciennete && <Badge><Clock className="h-3 w-3" />{e.anciennete}</Badge>}
                </div>
              </div>
            </div>

            <div className="space-y-6 p-5">
              <div>
                <TitreSection icone={<UserRound className="h-5 w-5" />}>Coordonnées personnelles</TitreSection>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Info icone={<Mail className="h-5 w-5" />} label="E-mail principal" valeur={me?.email ?? e.email ?? "—"} />
                  {e.email2 && <Info icone={<Mail className="h-5 w-5" />} label="E-mail secondaire" valeur={e.email2} />}
                  {e.telephone && <Info icone={<Phone className="h-5 w-5" />} label="Téléphone personnel" valeur={e.telephone} />}
                  {e.dateNaissance && <Info icone={<Calendar className="h-5 w-5" />} label="Date de naissance" valeur={e.dateNaissance} />}
                  {e.adresse && <Info icone={<MapPin className="h-5 w-5" />} label="Adresse postale" valeur={e.adresse} large />}
                </div>
              </div>

              {(e.responsable || e.emailResponsable) && (
                <div>
                  <TitreSection icone={<UserPlus className="h-5 w-5" />}>Responsable hiérarchique</TitreSection>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {e.responsable && <Info icone={<UserRound className="h-5 w-5" />} label="Nom" valeur={e.responsable} />}
                    {e.emailResponsable && <Info icone={<Mail className="h-5 w-5" />} label="E-mail" valeur={e.emailResponsable} />}
                  </div>
                </div>
              )}

              {(e.fermerSeul || e.prioritaireOuverture || e.remplacantOuverture || e.securiteStricte) && (
                <div>
                  <TitreSection icone={<Shield className="h-5 w-5" />}>Autorisations & sécurité</TitreSection>
                  <div className="flex flex-wrap gap-2">
                    {e.fermerSeul && <Badge fond="#E7EFE3" texte="#3D5439" className="px-3 py-1.5 text-sm"><Shield className="h-4 w-4" />Autorisé(e) à fermer seul(e)</Badge>}
                    {e.prioritaireOuverture && <Badge fond="#E1ECF7" texte="#2F5C86" className="px-3 py-1.5 text-sm"><Star className="h-4 w-4" />Prioritaire ouverture (7h)</Badge>}
                    {e.remplacantOuverture && <Badge fond="#F8F0D9" texte="#7A5D18" className="px-3 py-1.5 text-sm"><UserPlus className="h-4 w-4" />Remplaçant d'ouverture</Badge>}
                    {e.securiteStricte && <Badge fond="#FBEDEA" texte="#9C4232" className="px-3 py-1.5 text-sm"><AlertTriangle className="h-4 w-4" />Ne doit jamais être seul(e)</Badge>}
                  </div>
                </div>
              )}

              {(e.cumulHeuresMajorees != null || e.cumulHeuresMajoreesCadre != null) && (
                <div>
                  <TitreSection icone={<Timer className="h-5 w-5" />}>Compteurs d'heures</TitreSection>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {e.cumulHeuresMajorees != null && <Info icone={<Timer className="h-5 w-5" />} label="Heures majorées" valeur={duree(e.cumulHeuresMajorees)} />}
                    {e.cumulHeuresMajoreesCadre != null && <Info icone={<Timer className="h-5 w-5" />} label="Heures majorées cadre" valeur={duree(e.cumulHeuresMajoreesCadre)} />}
                  </div>
                </div>
              )}
            </div>
          </Carte>

          <div>
            <TitreSection icone={<FileText className="h-5 w-5" />}>Mes contrats</TitreSection>
            {data.contrats.length === 0 && <Vide texte="Aucun contrat trouvé." />}
            <div className="space-y-3">
              {data.contrats.map((c) => {
                const actif = !!c.statut && /actif/i.test(c.statut) && !/non/i.test(c.statut);
                return (
                  <Carte key={c.id} className={`p-5 ${actif ? "border-sauge-500/40" : ""}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-semibold">{c.reference}</h3>
                          {c.statut && <Badge fond={actif ? "#E7EFE3" : undefined} texte={actif ? "#3D5439" : undefined}>{c.statut.trim()}</Badge>}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-3 text-sm text-encre-douce">
                          {c.type && <span>{c.type}</span>}
                          {c.tempsHebdo && <span>{c.tempsHebdo} h / semaine</span>}
                        </div>
                      </div>
                      <div className="text-sm text-encre-douce">
                        Embauche : <span className="font-medium text-encre">{dateLongue(c.dateEmbauche)}</span>
                        {c.dateSortie && <> · Sortie : <span className="font-medium text-encre">{dateLongue(c.dateSortie)}</span></>}
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
                      {c.horaires.map((h, i) => {
                        const ok = h.arrivee != null || h.depart != null;
                        return (
                          <div key={i} className={`rounded-xl px-1 py-2 text-center ${ok ? "bg-sauge-50" : "bg-creme-100"}`}>
                            <div className="text-xs font-semibold text-encre-douce">{JOURS[i]}</div>
                            <div className="mt-0.5 text-xs tabular-nums">{ok ? `${horaire(h.arrivee)}–${horaire(h.depart)}` : "—"}</div>
                          </div>
                        );
                      })}
                    </div>
                  </Carte>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
