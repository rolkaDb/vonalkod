import { parseECode, tagMatchesCode } from '../additives';
import { findCustomHits } from '../custom';
import { evaluate, evaluateDiet } from '../diet';
import { tokenize } from '../text';
import { DEFAULT_PERSON, DietKey, DietProfile, Product } from '../types';

function product(overrides: Partial<Product> = {}): Product {
  return {
    code: '5999999000000',
    name: 'Teszt termék',
    brand: null,
    imageUrl: null,
    quantity: null,
    allergenTags: [],
    traceTags: [],
    labelTags: [],
    analysisTags: [],
    additiveTags: [],
    ingredientsText: null,
    ingredientsLang: 'hu',
    translation: null,
    ...overrides,
  };
}

const verdict = (text: string, diet: DietKey, tags: string[] = []) =>
  evaluateDiet(product({ ingredientsText: text, additiveTags: tags }), diet).verdict;

describe('E-számok a szövegben', () => {
  it('a szóközös és kötőjeles alak is egy szó', () => {
    expect(tokenize('E 621, E-150d, E330')).toEqual(['e621', 'e150d', 'e330']);
  });

  it('a magányos „e" betű nem olvad össze mással', () => {
    expect(tokenize('vitamin E, 2 g')).toEqual(['vitamin', 'e', '2', 'g']);
  });

  it('a kódot pontosan értelmezi', () => {
    expect(parseECode('E 621')).toBe('e621');
    expect(parseECode('e-160A')).toBe('e160a');
    expect(parseECode('pálmaolaj')).toBeNull();
  });

  it('az OFF-címke a betűs változatot is lefedi, a hosszabb számot nem', () => {
    expect(tagMatchesCode('en:e960a', 'e960')).toBe(true);
    expect(tagMatchesCode('en:e1105', 'e110')).toBe(false);
    expect(tagMatchesCode('en:e160a', 'e160b')).toBe(false);
  });

  it('a szulfit szűrő most a szóközös E-számot is látja', () => {
    expect(verdict('bor, tartósítószer: E 220', 'sulphite')).toBe('unsafe');
  });
});

describe('fenilalanin', () => {
  it('az aszpartámot nevén és E-számon is', () => {
    expect(verdict('víz, édesítőszer: aszpartám', 'phenylalanine')).toBe('unsafe');
    expect(verdict('water, sweetener (E951)', 'phenylalanine')).toBe('unsafe');
  });

  it('a kötelező figyelmeztető mondatot is', () => {
    expect(verdict('Fenilalaninforrást tartalmaz.', 'phenylalanine')).toBe('unsafe');
  });

  it('az adatbázis adalék-listájából is', () => {
    const finding = evaluateDiet(
      product({ ingredientsText: 'víz, ízesítő', additiveTags: ['en:e951'] }),
      'phenylalanine',
    );
    expect(finding.verdict).toBe('unsafe');
    expect(finding.evidence).toEqual(['E951 (aszpartám)']);
  });

  it('a szukralóz nem fenilalanin-forrás', () => {
    expect(verdict('víz, édesítőszer: szukralóz', 'phenylalanine')).toBe('safe');
  });
});

describe('jelölt színezékek', () => {
  it('a hat színezék bármelyike', () => {
    expect(verdict('cukor, színezék: tartrazin', 'colours')).toBe('unsafe');
    expect(verdict('sugar, colour: E129', 'colours')).toBe('unsafe');
    expect(verdict('sugar, colours (sunset yellow)', 'colours')).toBe('unsafe');
  });

  it('az E110 nem akad fenn az E1105 (lizozim) kódon', () => {
    expect(verdict('sajt, tartósítószer: E1105', 'colours')).toBe('safe');
  });

  it('más színezék nem számít', () => {
    expect(verdict('cukor, színezék: E160a, kurkumin', 'colours')).toBe('safe');
  });
});

describe('édesítőszerek', () => {
  it('a cukoralkoholokat is', () => {
    expect(verdict('rágógumi: xilit, szorbit', 'sweetener')).toBe('unsafe');
    expect(verdict('Süßstoff: Sucralose', 'sweetener')).toBe('unsafe');
  });

  it('a szteviol változatait az adatbázisból', () => {
    expect(verdict('víz, citromsav', 'sweetener', ['en:e960a'])).toBe('unsafe');
  });

  it('a szorbitán emulgeálószer és az izomaltulóz nem édesítőszer', () => {
    expect(verdict('emulgeálószer: szorbitán-monosztearát', 'sweetener')).toBe('safe');
    expect(verdict('izomaltulóz, víz', 'sweetener')).toBe('safe');
  });

  it('a cukor nem édesítőszer', () => {
    expect(verdict('cukor, glükózszirup, szacharóz', 'sweetener')).toBe('safe');
  });

  it('a „hozzáadott édesítőszer nélkül" nem találat', () => {
    expect(verdict('narancslé, édesítőszer nélkül', 'sweetener')).toBe('safe');
  });
});

describe('glutamát', () => {
  it('kötőjellel, egybeírva és E-számmal', () => {
    expect(verdict('só, ízfokozó: nátrium-glutamát', 'glutamate')).toBe('unsafe');
    expect(verdict('Salz, Geschmacksverstärker: Mononatriumglutamat', 'glutamate')).toBe('unsafe');
    expect(verdict('salt, flavour enhancer: E 621', 'glutamate')).toBe('unsafe');
  });

  it('a glutamin (aminosav) és az élesztőkivonat nem', () => {
    expect(verdict('L-glutamin, élesztőkivonat', 'glutamate')).toBe('safe');
  });

  it('összetevő-szöveg nélkül nem tudjuk', () => {
    expect(evaluateDiet(product(), 'glutamate').verdict).toBe('unknown');
  });
});

describe('E-szám a saját listán', () => {
  const only = (custom: string[]): DietProfile => ({
    ...DEFAULT_PERSON,
    diets: { ...DEFAULT_PERSON.diets, gluten: false, lactose: false },
    custom,
  });
  const words = (text: string, entries: string[]) =>
    findCustomHits(text, entries).map((hit) => hit.original);

  it('bármelyik írásmóddal megtalálja', () => {
    expect(words('só, E 621, cukor', ['E621'])).toEqual(['E 621']);
    expect(words('só, E621, cukor', ['e 621'])).toEqual(['E621']);
  });

  it('az ismert adalékot a nevén is', () => {
    expect(words('só, nátrium-glutamát', ['E621'])).toEqual(['nátrium-glutamát']);
    expect(words('sugar, monosodium glutamate', ['E621'])).toEqual(['monosodium glutamate']);
  });

  it('pontosan: az E110 nem az E1105, a szorbit nem a szorbitán', () => {
    expect(words('sajt, E1105', ['E110'])).toEqual([]);
    expect(words('szorbitán-monosztearát', ['E420'])).toEqual([]);
    expect(words('szorbittal édesítve', ['E420'])).toEqual(['szorbittal']);
  });

  it('a kód a betűs változatot is lefedi', () => {
    expect(words('színezék: E160a', ['E160'])).toEqual(['E160a']);
  });

  it('az adatbázis adalék-listájából is, ismeretlen névnél is', () => {
    const [finding] = evaluate(
      product({ ingredientsText: 'víz, sűrítőanyag', additiveTags: ['en:e415'] }),
      only(['E415']),
    );
    expect(finding.verdict).toBe('unsafe');
    expect(finding.evidence).toEqual(['E415']);
  });

  it('nem E-számos szónál marad a régi viselkedés', () => {
    expect(words('pálmaolaj, víz', ['olaj'])).toEqual(['pálmaolaj']);
  });
});
