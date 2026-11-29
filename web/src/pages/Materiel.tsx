// Page vide dans Softr (seulement l'en-tête) : reprise à l'identique, prête à être complétée.
import { Package } from "lucide-react";
import { EnTete, Vide } from "../components/ui";

export default function Materiel() {
  return (
    <>
      <EnTete titre="Mon matériel" sousTitre="Le matériel qui vous est attribué." />
      <Vide icone={<Package className="h-8 w-8" />} texte="Cette rubrique arrive bientôt." />
    </>
  );
}
