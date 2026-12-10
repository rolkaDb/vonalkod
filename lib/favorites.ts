import { HistoryEntry } from './history';
import { DIET_KEYS, DietKey, Verdict } from './types';

/** „Kedvenc" = rendszeresen veszem, „kerülendő" = tudom, hogy nem jó nekem. */
export type FavoriteKind = 'favorite' | 'avoid';

export type FavoriteEntry = HistoryEntry & { kind: FavoriteKind; addedAt: string };

export type FavoriteMap = Record<string, FavoriteEntry>;

/**
 * Ugyanarra a jelölésre koppintva levesszük, a másikra váltva átsoroljuk.
 * Egy termék egyszerre nem lehet kedvenc és kerülendő is.
 */
export function toggleFavorite(
  favorites: FavoriteMap,
  entry: HistoryEntry,
  kind: FavoriteKind,
  now: Date = new Date(),
): FavoriteMap {
  const next = { ...favorites };
  const current = next[entry.code];

  if (current?.kind === kind) {
    delete next[entry.code];
    return next;
  }

  next[entry.code] = { ...entry, kind, addedAt: now.toISOString() };
  return next;
}

/**
 * Egy már megjelölt termék adatainak frissítése új beolvasás vagy későn
 * megérkező fordítás után. A jelölés fajtája és ideje marad; ha a termék
 * nincs megjelölve, a térkép változatlan (ugyanaz az objektum).
 */
export function refreshFavorite(favorites: FavoriteMap, entry: HistoryEntry): FavoriteMap {
  const current = favorites[entry.code];
  if (!current) return favorites;
  return {
    ...favorites,
    [entry.code]: { ...current, ...entry, kind: current.kind, addedAt: current.addedAt },
  };
}

export function kindOf(favorites: FavoriteMap, code: string): FavoriteKind | null {
  return favorites[code]?.kind ?? null;
}

/** Legutóbb hozzáadott elöl. */
export function listByKind(favorites: FavoriteMap, kind: FavoriteKind): FavoriteEntry[] {
  return Object.values(favorites)
    .filter((entry) => entry.kind === kind)
    .sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
}

const VERDICTS: Verdict[] = ['safe', 'caution', 'unknown', 'unsafe'];

function parseVerdicts(value: unknown): Partial<Record<DietKey, Verdict>> | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  const verdicts: Partial<Record<DietKey, Verdict>> = {};
  for (const diet of DIET_KEYS) {
    const verdict = raw[diet];
    if (VERDICTS.includes(verdict as Verdict)) verdicts[diet] = verdict as Verdict;
  }
  return Object.keys(verdicts).length > 0 ? verdicts : undefined;
}

function parseEntry(code: string, value: unknown): FavoriteEntry | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (raw.kind !== 'favorite' && raw.kind !== 'avoid') return null;

  const text = (key: string): string | null =>
    typeof raw[key] === 'string' && (raw[key] as string).length > 0 ? (raw[key] as string) : null;

  return {
    code,
    name: text('name'),
    brand: text('brand'),
    imageUrl: text('imageUrl'),
    verdict:
      raw.verdict === 'safe' || raw.verdict === 'caution' || raw.verdict === 'unsafe'
        ? raw.verdict
        : 'unknown',
    // Az étrendenkénti bontás nélkül a Kedvencek fülön az étrend-szűrő újraindítás
    // után üres listát adna – ezért ezt is visszaolvassuk, nem csak az összesítőt.
    verdicts: parseVerdicts(raw.verdicts),
    scannedAt: text('scannedAt') ?? new Date(0).toISOString(),
    kind: raw.kind,
    addedAt: text('addedAt') ?? new Date(0).toISOString(),
  };
}

export function parseFavorites(raw: string | null): FavoriteMap {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};

    const favorites: FavoriteMap = {};
    for (const [code, value] of Object.entries(parsed as Record<string, unknown>)) {
      const entry = parseEntry(code, value);
      if (entry) favorites[code] = entry;
    }
    return favorites;
  } catch {
    return {};
  }
}
