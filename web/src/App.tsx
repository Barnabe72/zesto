import { Navigate, Route, Routes } from "react-router-dom";
import { useSession } from "./session";
import { Layout } from "./components/Layout";
import { Chargement } from "./components/ui";
import Connexion from "./pages/Connexion";
import MotDePasse from "./pages/MotDePasse";
import Accueil from "./pages/Accueil";
import Pointage from "./pages/Pointage";
import Planning from "./pages/Planning";
import Conges from "./pages/Conges";
import Materiel from "./pages/Materiel";
import Informations from "./pages/Informations";
import Communication from "./pages/Communication";
import CommandeCommunication from "./pages/CommandeCommunication";
import Compte from "./pages/Compte";

export default function App() {
  const { me, chargement } = useSession();
  if (chargement) return <Chargement texte="Ouverture du portail…" />;

  return (
    <Routes>
      <Route path="/connexion" element={me ? <Navigate to="/" replace /> : <Connexion />} />
      <Route path="/mot-de-passe" element={<MotDePasse />} />
      <Route
        path="*"
        element={
          !me ? (
            <Navigate to="/connexion" replace />
          ) : (
            <Layout>
              <Routes>
                <Route path="/" element={<Accueil />} />
                <Route path="/pointage" element={<Pointage />} />
                <Route path="/planning" element={<Planning />} />
                <Route path="/conges" element={<Conges />} />
                <Route path="/materiel" element={<Materiel />} />
                <Route path="/informations" element={<Informations />} />
                <Route path="/communication" element={<Communication />} />
                <Route path="/commande-communication" element={<CommandeCommunication />} />
                <Route path="/compte" element={<Compte />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          )
        }
      />
    </Routes>
  );
}
