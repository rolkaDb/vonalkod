import {
  backupFileName,
  BackupData,
  BackupError,
  buildBackup,
  describeBackup,
  parseBackup,
  serializeBackup,
} from '../backup-format';
import { HistoryEntry } from '../history';
import { emptyNote } from '../notes';
import { parseProfile } from '../storage';

const entry: HistoryEntry = {
  code: '5998200000001',
  name: 'Zabkeksz',
  brand: 'Példa',
  imageUrl: null,
  verdict: 'caution',
  verdicts: { gluten: 'caution' },
  scannedAt: '2026-12-01T10:00:00.000Z',
};

function sample(): BackupData {
  const profile = parseProfile(null);
  profile.people[0].diets.egg = true;
  profile.people[0].strict = true;
  profile.people.push({ ...profile.people[0], id: 'p1', name: 'Panni', custom: ['méz'] });

  const note = { ...emptyNote('5998200000001', 'Zabkeksz'), comment: 'zabot tartalmaz' };
  note.diets.gluten = 'unsafe';

  return {
    profile,
    history: [entry],
    notes: { [note.code]: note },
    favorites: {
      [entry.code]: { ...entry, kind: 'avoid', addedAt: '2026-12-02T09:00:00.000Z' },
    },
  };
}

describe('mentés és visszatöltés', () => {
  it('ami kimegy, az változatlanul jön vissza', () => {
    const data = sample();
    expect(parseBackup(serializeBackup(data))).toEqual(data);
  });

  it('a fájl azonosítja magát és a formátumát', () => {
    const backup = buildBackup(sample(), new Date('2026-12-09T12:00:00.000Z'));
    expect(backup.app).toBe('mentes');
    expect(backup.version).toBe(1);
    expect(backup.exportedAt).toBe('2026-12-09T12:00:00.000Z');
  });

  it('a termék-gyorsítótár nem kerül a mentésbe', () => {
    expect(Object.keys(buildBackup(sample()))).not.toContain('cache');
  });
});

describe('parseBackup – rossz fájlok', () => {
  const fails = (text: string, message: RegExp) => {
    expect(() => parseBackup(text)).toThrow(BackupError);
    expect(() => parseBackup(text)).toThrow(message);
  };

  it('nem JSON', () => fails('ez egy fénykép', /nem olvasható/));
  it('más app mentése', () => fails('{"app":"koltsegkoveto","version":1}', /nem a Mentes/));
  it('tömb vagy null', () => {
    fails('[]', /nem a Mentes/);
    fails('null', /nem a Mentes/);
  });
  it('újabb appverzió mentése', () =>
    fails('{"app":"mentes","version":2,"profile":{}}', /újabb változata/));
  it('hiányzó étrend-beállítás', () => fails('{"app":"mentes","version":1}', /étrend-beállítás/));
});

describe('parseBackup – hiányos, de használható fájl', () => {
  it('a hiányzó listák üresek lesznek, nem hiba', () => {
    const data = parseBackup('{"app":"mentes","version":1,"profile":{"diets":{"egg":true}}}');
    expect(data.profile.people[0].diets.egg).toBe(true);
    expect(data.history).toEqual([]);
    expect(data.notes).toEqual({});
    expect(data.favorites).toEqual({});
  });

  it('a hibás bejegyzéseket kihagyja, a jókat megtartja', () => {
    const text = JSON.stringify({
      app: 'mentes',
      version: 1,
      profile: {},
      history: [entry, { code: 42 }, 'szemét'],
    });
    expect(parseBackup(text).history.map((item) => item.code)).toEqual([entry.code]);
  });

  it('ismeretlen étrend-kulcsot nem enged be a profilba', () => {
    const data = parseBackup('{"app":"mentes","version":1,"profile":{"diets":{"kalapacs":true}}}');
    expect(Object.keys(data.profile.people[0].diets)).not.toContain('kalapacs');
  });
});

describe('segédek', () => {
  it('összefoglalja, mi van a mentésben', () => {
    expect(describeBackup(sample())).toBe('1 előzmény, 1 kedvenc vagy kerülendő, 1 jegyzet');
  });

  it('a fájlnév a helyi napot tartalmazza', () => {
    expect(backupFileName(new Date(2026, 11, 9, 23, 30))).toBe('mentes-2026-12-09.json');
  });
});
