import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import type { Role, SessionUser } from "@shared/types";

type Me = SessionUser & { push: boolean; mdpParDefaut?: boolean };
const Ctx = createContext<{ me: Me | null; chargement: boolean; rafraichir: () => Promise<void> }>({
  me: null,
  chargement: true,
  rafraichir: async () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [chargement, setChargement] = useState(true);
  const rafraichir = async () => {
    try {
      setMe(await api<Me>("/me"));
    } catch {
      setMe(null);
    } finally {
      setChargement(false);
    }
  };
  useEffect(() => {
    void rafraichir();
  }, []);
  return <Ctx.Provider value={{ me, chargement, rafraichir }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);
export const aRole = (me: SessionUser | null, ...roles: Role[]) => !!me && roles.some((r) => me.roles.includes(r));
