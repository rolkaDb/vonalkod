import { FavoriteMap, parseFavorites } from './favorites';
import { dayKey } from './format';
import { HistoryEntry, parseHistory } from './history';
import { NoteMap, parseNotes } from './notes';
import { parseProfile } from './storage';
import { Profile } from './types';

/**
 * A mentésfájl szerkezete – natív modul nélkül, hogy tesztelhető legyen.
 *
 * Az `app` és a `version` mezőből tudjuk visszatöltéskor, hogy tényleg a mi
 * fájlunkat kaptuk-e, és melyik formátumban. Ha egyszer változik a szerkezet,
 * a `version` alapján a régi mentést át lehet alakítani, nem kell elutasítani.
 *
 * A termék-gyorsítótár **szándékosan nincs benne**: az újra letölthető
 * közösségi adat, csak felfújná a fájlt. Ami benne van, az mind a
 * felhasználó saját munkája.
 */
export const BACKUP_APP = 'mentes';
export const BACKUP_VERSION = 1;

export type BackupData = {
  profile: Profile;
  history: HistoryEntry[];
  notes: NoteMap;
  favorites: FavoriteMap;
};

export type Backup = BackupData & {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
};

export class BackupError extends Error {}

export function buildBackup(data: BackupData, now: Date = new Date()): Backup {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    ...data,
  };
}

export function serializeBackup(data: BackupData, now: Date = new Date()): string {
  return JSON.stringify(buildBackup(data, now), null, 2);
}

/**
 * Mentésfájl beolvasása.
 *
 * Az egyes részeket ugyanazok a `parse…` függvények tisztítják meg, amelyek
 * az AsyncStorage-ból olvasnak: így egy kézzel szerkesztett vagy félig sérült
 * fájlból sem kerülhet rossz alakú adat az appba, és nincs második, eltérő
 * szabályrendszer.
 *
 * Csak akkor dobunk hibát, ha a fájl egészében használhatatlan – egy-egy
 * hibás bejegyzést a `parse…` függvények csendben kihagynak.
 */
export function parseBackup(text: string): BackupData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError('A fájl nem olvasható. Biztosan a Mentes mentésfájlját választottad?');
  }

  const raw = parsed as Record<string, unknown> | null;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw) || raw.app !== BACKUP_APP) {
    throw new BackupError('Ez nem a Mentes mentésfájlja.');
  }

  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION) {
    throw new BackupError(
      'Ezt a mentést az app egy újabb változata készítette. Frissítsd az appot, és próbáld újra.',
    );
  }

  if (typeof raw.profile !== 'object' || raw.profile === null) {
    throw new BackupError('A mentésfájl sérült: hiányzik belőle az étrend-beállítás.');
  }

  const part = (value: unknown) => (value === undefined ? null : JSON.stringify(value));

  return {
    profile: parseProfile(part(raw.profile)),
    history: parseHistory(part(raw.history)),
    notes: parseNotes(part(raw.notes)),
    favorites: parseFavorites(part(raw.favorites)),
  };
}

/** Rövid összefoglaló a visszatöltés megerősítéséhez: mit fog felülírni. */
export function describeBackup(data: BackupData): string {
  const parts = [
    `${data.history.length} előzmény`,
    `${Object.keys(data.favorites).length} kedvenc vagy kerülendő`,
    `${Object.keys(data.notes).length} jegyzet`,
  ];
  return parts.join(', ');
}

export function backupFileName(now: Date = new Date()): string {
  return `mentes-${dayKey(now)}.json`;
}
