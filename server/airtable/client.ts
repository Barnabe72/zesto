// Client minimal pour l'API REST Airtable : lecture paginée, création, mise à jour.
// Gère la limite de 5 requêtes/seconde par base avec une file d'attente simple.

import { config } from "../config.js";

export interface AirtableRecord {
  id: string;
  createdTime: string;
  fields: Record<string, unknown>;
}

const API = "https://api.airtable.com/v0";
const queues = new Map<string, Promise<unknown>>();

function enqueue<T>(baseId: string, task: () => Promise<T>): Promise<T> {
  const previous = queues.get(baseId) ?? Promise.resolve();
  const next = previous.then(
    () => new Promise((r) => setTimeout(r, 210)).then(task),
    () => new Promise((r) => setTimeout(r, 210)).then(task),
  );
  queues.set(baseId, next.catch(() => undefined));
  return next;
}

async function call<T>(baseId: string, path: string, init?: RequestInit, attempt = 0): Promise<T> {
  return enqueue(baseId, async () => {
    const res = await fetch(`${API}/${baseId}/${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${config.airtable.token}`,
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    if (res.status === 429 && attempt < 3) {
      await new Promise((r) => setTimeout(r, 30_000 / 4));
      return call<T>(baseId, path, init, attempt + 1);
    }
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Airtable ${res.status} sur ${decodeURIComponent(path.split("?")[0])} : ${body.slice(0, 300)}`);
    }
    return (await res.json()) as T;
  });
}

export interface SelectOptions {
  filterByFormula?: string;
  fields?: string[];
  sort?: { field: string; direction?: "asc" | "desc" }[];
  maxRecords?: number;
  /** Réponse indexée par identifiant de champ (fld…) plutôt que par nom : insensible aux renommages. */
  parIdDeChamp?: boolean;
}

export async function selectAll(baseId: string, table: string, opts: SelectOptions = {}): Promise<AirtableRecord[]> {
  const records: AirtableRecord[] = [];
  let offset: string | undefined;
  do {
    const params = new URLSearchParams();
    if (opts.filterByFormula) params.set("filterByFormula", opts.filterByFormula);
    if (opts.maxRecords) params.set("maxRecords", String(opts.maxRecords));
    opts.fields?.forEach((f) => params.append("fields[]", f));
    opts.sort?.forEach((s, i) => {
      params.set(`sort[${i}][field]`, s.field);
      params.set(`sort[${i}][direction]`, s.direction ?? "asc");
    });
    if (opts.parIdDeChamp) params.set("returnFieldsByFieldId", "true");
    params.set("pageSize", "100");
    params.set("timeZone", "Europe/Paris");
    params.set("userLocale", "fr");
    if (offset) params.set("offset", offset);
    const page = await call<{ records: AirtableRecord[]; offset?: string }>(
      baseId,
      `${encodeURIComponent(table)}?${params.toString()}`,
    );
    records.push(...page.records);
    offset = page.offset;
  } while (offset && (!opts.maxRecords || records.length < opts.maxRecords));
  return records;
}

export async function find(baseId: string, table: string, id: string): Promise<AirtableRecord> {
  return call<AirtableRecord>(baseId, `${encodeURIComponent(table)}/${id}`);
}


/** Refuse toute écriture quand LECTURE_SEULE=1 (tests avec les vraies données sans rien modifier). */
export class LectureSeuleError extends Error {
  status = 403;
  constructor() {
    super("Mode lecture seule : rien n'est enregistré dans Airtable.");
  }
}
function verifierEcriture() {
  if (config.lectureSeule) throw new LectureSeuleError();
}

export async function update(baseId: string, table: string, id: string, fields: Record<string, unknown>) {
  verifierEcriture();
  return call<AirtableRecord>(baseId, `${encodeURIComponent(table)}/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ fields, typecast: true }),
  });
}

export async function create(baseId: string, table: string, fields: Record<string, unknown>) {
  verifierEcriture();
  return call<AirtableRecord>(baseId, encodeURIComponent(table), {
    method: "POST",
    body: JSON.stringify({ fields, typecast: true }),
  });
}

/** Échappe une valeur pour l'insérer entre guillemets dans une formule Airtable. */
export function str(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

// --- Lecture tolérante des valeurs de champs ---

export function text(v: unknown): string {
  if (v == null) return "";
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join(", ");
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return String(o.name ?? o.label ?? o.value ?? "");
  }
  return String(v).trim();
}

export function textOrNull(v: unknown): string | null {
  const t = text(v);
  return t ? t : null;
}

export function num(v: unknown): number | null {
  if (Array.isArray(v)) {
    const values = v.map(num).filter((n): n is number => n != null);
    return values.length ? values.reduce((a, b) => a + b, 0) : null;
  }
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
  return null;
}

export function bool(v: unknown): boolean {
  if (Array.isArray(v)) return v.some(bool);
  return v === true;
}

export function attachments(v: unknown): { url: string; filename: string; thumb: string | null; size: number | null }[] {
  const list = Array.isArray(v) ? v.flat() : v ? [v] : [];
  return list
    .filter((a): a is Record<string, any> => typeof a === "object" && a !== null && typeof a.url === "string")
    .map((a) => ({
      url: a.url as string,
      filename: (a.filename as string) ?? "Document",
      thumb: (a.thumbnails?.large?.url ?? a.thumbnails?.small?.url ?? null) as string | null,
      size: typeof a.size === "number" ? a.size : null,
    }));
}

export function firstImage(v: unknown): string | null {
  const a = attachments(v)[0];
  return a ? a.thumb ?? a.url : null;
}

export function dateOnly(v: unknown): string | null {
  const t = text(v);
  return t ? t.slice(0, 10) : null;
}
