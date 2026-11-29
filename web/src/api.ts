// Accès à l'API du portail. Le front ne connaît ni Airtable ni Supabase.

export const DEMO = import.meta.env.MODE === "demo";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Retour à l'écran de connexion (rechargement simple en démo, où il n'y a pas d'URL par page). */
export function allerConnexion() {
  if (DEMO) window.location.reload();
  else window.location.assign("/connexion");
}

export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const method = init?.method ?? (init?.json !== undefined ? "POST" : "GET");
  if (DEMO) {
    const { demoApi } = await import("./demo/backend");
    try {
      return (await demoApi(path, method, init?.json)) as T;
    } catch (e) {
      throw new ApiError((e as { status?: number }).status ?? 500, (e as Error).message);
    }
  }
  const res = await fetch(`/api${path}`, {
    credentials: "same-origin",
    ...init,
    method,
    headers: { ...(init?.json !== undefined ? { "Content-Type": "application/json" } : {}), ...(init?.headers ?? {}) },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  if (res.status === 401 && !path.startsWith("/auth") && path !== "/me") allerConnexion();
  const data = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Une erreur est survenue");
  return data as T;
}

/** Chemin d'un fichier public (icônes), valable aussi quand l'app est servie depuis un sous-dossier. */
export const fichier = (chemin: string) => `${import.meta.env.BASE_URL}${chemin.replace(/^\//, "")}`;
