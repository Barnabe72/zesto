import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, MemoryRouter, useLocation } from "react-router-dom";
import App from "./App";
import { SessionProvider } from "./session";
import { ToastProvider } from "./components/ui";
import { enregistrerServiceWorker } from "./pwa";
import { DEMO } from "./api";
import "./index.css";

if (!DEMO) enregistrerServiceWorker();

/** En démo : la page courante est reflétée dans un #nom simple (seul format accepté par le lien Claude). */
function SynchroAncre() {
  const { pathname } = useLocation();
  useEffect(() => {
    const nom = pathname.replace(/^\//, "");
    history.replaceState(null, "", nom ? `#${nom}` : location.pathname + location.search);
    // Le défilement se fait dans #root (la page elle-même est figée)
    document.getElementById("root")?.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

const contenu = (
  <SessionProvider>
    <ToastProvider>
      <App />
    </ToastProvider>
  </SessionProvider>
);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {DEMO ? (
      <MemoryRouter initialEntries={["/" + location.hash.replace(/^#/, "")]}>
        <SynchroAncre />
        {contenu}
      </MemoryRouter>
    ) : (
      <BrowserRouter>{contenu}</BrowserRouter>
    )}
  </React.StrictMode>,
);
