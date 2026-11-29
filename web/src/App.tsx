import { Navigate, Route, Routes } from "react-router-dom";
import { aRole, useSession } from "./session";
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
  // Comme les groupes Softr : seules les équipes Back-office et Distance ont les pages personnelles
  const equipe = aRole(me, "backOffice", "distance");
  const page = (el: React.ReactElement) => (equipe ? el : <Navigate to="/" replace />);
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
                <Route path="/pointage" element={page(<Pointage />)} />
                <Route path="/planning" element={page(<Planning />)} />
                <Route path="/conges" element={page(<Conges />)} />
                <Route path="/materiel" element={page(<Materiel />)} />
                <Route path="/informations" element={page(<Informations />)} />
                <Route path="/communication" element={page(<Communication />)} />
                <Route path="/commande-communication" element={page(<CommandeCommunication />)} />
                <Route path="/compte" element={<Compte />} />
                {/* Anciennes adresses Softr (favoris des salarié(e)s) */}
                <Route path="/mon-planning" element={<Navigate to="/planning" replace />} />
                <Route path="/mes-cong-s" element={<Navigate to="/conges" replace />} />
                <Route path="/top-15" element={<Navigate to="/communication" replace />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          )
        }
      />
    </Routes>
  );
}
