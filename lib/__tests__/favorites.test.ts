import {
  FavoriteMap,
  kindOf,
  listByKind,
  parseFavorites,
  refreshFavorite,
  toggleFavorite,
} from '../favorites';
import { HistoryEntry } from '../history';

function entry(code: string): HistoryEntry {
  return {
    code,
    name: `Termék ${code}`,
    brand: null,
    imageUrl: null,
    verdict: 'safe',
    scannedAt: '2026-08-12T10:00:00.000Z',
  };
}

describe('toggleFavorite', () => {
  it('felveszi a jelölést', () => {
    const favorites = toggleFavorite({}, entry('111'), 'favorite');
    expect(kindOf(favorites, '111')).toBe('favorite');
  });

  it('ugyanarra a jelölésre koppintva leveszi', () => {
    let favorites = toggleFavorite({}, entry('111'), 'favorite');
    favorites = toggleFavorite(favorites, entry('111'), 'favorite');
    expect(kindOf(favorites, '111')).toBeNull();
    expect(Object.keys(favorites)).toHaveLength(0);
  });

  it('a másikra váltva átsorol, nem duplikál', () => {
    // Egy termék nem lehet egyszerre kedvenc és kerülendő.
    let favorites = toggleFavorite({}, entry('111'), 'favorite');
    favorites = toggleFavorite(favorites, entry('111'), 'avoid');
    expect(kindOf(favorites, '111')).toBe('avoid');
    expect(Object.keys(favorites)).toHaveLength(1);
  });

  it('nem módosítja az eredeti térképet', () => {
    const original: FavoriteMap = {};
    toggleFavorite(original, entry('111'), 'favorite');
    expect(original).toEqual({});
  });
});

describe('listByKind', () => {
  it('csak a kért fajtát adja, legutóbb hozzáadott elöl', () => {
    let favorites = toggleFavorite({}, entry('111'), 'favorite', new Date('2026-08-10T10:00:00Z'));
    favorites = toggleFavorite(favorites, entry('222'), 'avoid', new Date('2026-08-11T10:00:00Z'));
    favorites = toggleFavorite(favorites, entry('333'), 'favorite', new Date('2026-08-12T10:00:00Z'));

    expect(listByKind(favorites, 'favorite').map((item) => item.code)).toEqual(['333', '111']);
    expect(listByKind(favorites, 'avoid').map((item) => item.code)).toEqual(['222']);
  });
});

describe('parseFavorites', () => {
  it('újraindítás után is megmarad az étrendenkénti bontás (különben üres a szűrt lista)', () => {
    const stored = JSON.stringify({
      '111': {
        kind: 'favorite',
        verdict: 'safe',
        verdicts: { gluten: 'safe', lactose: 'unsafe', kalapacs: 'safe', egg: 'talán' },
        scannedAt: '2026-12-01T10:00:00.000Z',
        addedAt: '2026-12-01T10:00:00.000Z',
      },
    });
    expect(parseFavorites(stored)['111'].verdicts).toEqual({ gluten: 'safe', lactose: 'unsafe' });
  });


  it('üres vagy sérült mentésnél üres térképet ad', () => {
    expect(parseFavorites(null)).toEqual({});
    expect(parseFavorites('nem json')).toEqual({});
    expect(parseFavorites('[1,2]')).toEqual({});
  });

  it('visszaolvassa a mentett jelöléseket', () => {
    const raw = JSON.stringify(toggleFavorite({}, entry('111'), 'avoid'));
    expect(kindOf(parseFavorites(raw), '111')).toBe('avoid');
  });

  it('kidobja az ismeretlen fajtájú tételeket', () => {
    const raw = JSON.stringify({ '111': { kind: 'valami' }, '222': { kind: 'favorite' } });
    expect(Object.keys(parseFavorites(raw))).toEqual(['222']);
  });

  it('az ismeretlen ítéletet „nincs adat"-ra hozza', () => {
    const raw = JSON.stringify({ '111': { kind: 'favorite', verdict: 'zold' } });
    expect(parseFavorites(raw)['111'].verdict).toBe('unknown');
  });
});

describe('refreshFavorite', () => {
  const base: HistoryEntry = {
    code: '222',
    name: 'Kenyér',
    brand: null,
    imageUrl: null,
    verdict: 'unknown',
    scannedAt: '2026-12-01T10:00:00.000Z',
  };

  it('a megjelölt termék megkapja a friss ítéletet, a jelölés marad', () => {
    const marked = toggleFavorite({}, base, 'favorite', new Date('2026-12-01T11:00:00.000Z'));
    const next = refreshFavorite(marked, {
      ...base,
      verdict: 'unsafe',
      verdicts: { gluten: 'unsafe', lactose: 'safe' },
    });
    expect(next['222'].verdicts).toEqual({ gluten: 'unsafe', lactose: 'safe' });
    expect(next['222'].kind).toBe('favorite');
    expect(next['222'].addedAt).toBe('2026-12-01T11:00:00.000Z');
  });

  it('nem jelölt terméknél ugyanazt az objektumot adja vissza (nincs fölösleges mentés)', () => {
    const favorites: FavoriteMap = {};
    expect(refreshFavorite(favorites, base)).toBe(favorites);
  });
});
