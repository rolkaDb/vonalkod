import {
  CUSTOM_MAX_LENGTH,
  CUSTOM_MAX_WORDS,
  checkCustomWord,
  cleanCustomList,
  findCustomHits,
} from '../custom';
import { evaluate, evaluateWithNote, verdictMap } from '../diet';
import { emptyNote } from '../notes';
import { parseProfile } from '../storage';
import { DEFAULT_PERSON, Product, DietProfile } from '../types';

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

/** Csak a saját lista, beépített szűrő nélkül. */
function customOnly(custom: string[], strict = false): DietProfile {
  const diets = { ...DEFAULT_PERSON.diets, gluten: false, lactose: false };
  return { ...DEFAULT_PERSON, diets, custom, strict };
}

const words = (text: string, entries: string[]) =>
  findCustomHits(text, entries).map((hit) => hit.original);

describe('saját szó felvétele', () => {
  it('a szóközöket rendbe teszi', () => {
    expect(checkCustomWord('  pálma   olaj ', [])).toEqual({ ok: true, word: 'pálma olaj' });
  });

  it('az üres és az egybetűs szót nem veszi fel', () => {
    expect(checkCustomWord('   ', []).ok).toBe(false);
    expect(checkCustomWord('a', []).ok).toBe(false);
    expect(checkCustomWord('!!', []).ok).toBe(false);
  });

  it('a túl hosszút nem veszi fel', () => {
    expect(checkCustomWord('x'.repeat(CUSTOM_MAX_LENGTH + 1), []).ok).toBe(false);
  });

  it('az ismétlést ékezettől és kis-nagybetűtől függetlenül kiszűri', () => {
    const check = checkCustomWord('PALMAOLAJ', ['pálmaolaj']);
    expect(check).toEqual({ ok: false, message: 'Ez már szerepel a listán.' });
  });

  it('a lista mérete korlátos', () => {
    const full = Array.from({ length: CUSTOM_MAX_WORDS }, (_, i) => `szo${'x'.repeat(i)}`);
    expect(checkCustomWord('aszpartám', full).ok).toBe(false);
  });

  it('a mentett listából kidobja a hibás és ismétlődő elemeket', () => {
    expect(cleanCustomList(['méz', 42, 'Méz', '', null, 'aszpartám'])).toEqual(['méz', 'aszpartám']);
  });
});

describe('saját szavak keresése', () => {
  it('a ragozott és összetett alakot is megtalálja', () => {
    expect(words('Pálmaolaj, cukor, pálmazsír', ['pálma'])).toEqual(['Pálmaolaj', 'pálmazsír']);
  });

  it('négy betűtől a szó belsejében is egyezik', () => {
    expect(words('napraforgóolaj, pálmaolaj', ['olaj'])).toEqual(['napraforgóolaj', 'pálmaolaj']);
  });

  it('rövid szónál csak kevés toldalékot enged', () => {
    expect(words('sós karamell, sovány tejpor', ['só'])).toEqual(['sós']);
    expect(words('mézzel, mézes', ['méz'])).toEqual(['mézzel', 'mézes']);
  });

  it('a többszavas elem a kötőjeles alakra is illik', () => {
    expect(words('ízfokozó (nátrium-glutamát)', ['nátrium glutamát'])).toEqual(['nátrium-glutamát']);
  });

  it('a tagadott alakot nem veszi találatnak', () => {
    expect(words('pálmaolajmentes keksz', ['pálmaolaj'])).toEqual([]);
    expect(words('pálmaolaj nélkül készült', ['pálmaolaj'])).toEqual([]);
  });

  it('egy szót csak egyszer emel ki, akkor is, ha két elemre illik', () => {
    expect(words('pálmaolaj', ['pálma', 'pálmaolaj'])).toHaveLength(1);
  });
});

describe('saját lista az ítéletben', () => {
  it('üres listánál nincs saját sor', () => {
    const findings = evaluate(product({ ingredientsText: 'cukor' }), customOnly([]));
    expect(findings).toEqual([]);
  });

  it('találatnál tiltás, a szövegbeli alakkal', () => {
    const [finding] = evaluate(
      product({ ingredientsText: 'búzaliszt, Pálmaolaj, só' }),
      customOnly(['pálmaolaj']),
    );
    expect(finding.diet).toBe('custom');
    expect(finding.verdict).toBe('unsafe');
    expect(finding.evidence).toEqual(['pálmaolaj']);
    expect(finding.spans).toEqual([{ text: 'Pálmaolaj', start: 11, end: 20 }]);
  });

  it('ha nincs benne, mentes', () => {
    const [finding] = evaluate(product({ ingredientsText: 'búzaliszt, só' }), customOnly(['méz']));
    expect(finding.verdict).toBe('safe');
  });

  it('összetevők nélkül nem állítja, hogy mentes', () => {
    const [finding] = evaluate(product(), customOnly(['méz']));
    expect(finding.verdict).toBe('unknown');
  });

  it('a nyomokban-rész óvatos, szigorú módban tiltás', () => {
    const translated = product({
      ingredientsText: 'Zucker, Kakao',
      ingredientsLang: 'de',
      translation: { text: 'cukor, kakaó', traces: 'mogyoró, méz', fromLang: 'de', at: '2026-12-11T10:00:00Z' },
    });
    expect(evaluate(translated, customOnly(['méz']))[0].verdict).toBe('caution');
    expect(evaluate(translated, customOnly(['méz'], true))[0].verdict).toBe('unsafe');
  });

  it('a jegyzet nem írja felül, és az előzménybe nem kerül', () => {
    const note = { ...emptyNote('5999999000000'), diets: { ...emptyNote('x').diets, gluten: 'safe' as const } };
    const profile = { ...customOnly(['pálmaolaj']), diets: { ...customOnly([]).diets, gluten: true } };
    const findings = evaluateWithNote(product({ ingredientsText: 'pálmaolaj' }), note, profile);
    expect(findings.find((f) => f.diet === 'custom')?.verdict).toBe('unsafe');
    expect(verdictMap(findings)).toEqual({ gluten: 'safe' });
  });

  it('adatbázisban nem szereplő terméknél is megjelenik, ismeretlenként', () => {
    const findings = evaluateWithNote(null, null, customOnly(['méz']));
    expect(findings).toEqual([expect.objectContaining({ diet: 'custom', verdict: 'unknown' })]);
  });
});

describe('saját lista mentése', () => {
  it('visszaolvassa és megtisztítja', () => {
    const raw = JSON.stringify({ diets: { gluten: true }, custom: ['méz', 'Méz', 7, 'aszpartám'] });
    expect(parseProfile(raw).people[0].custom).toEqual(['méz', 'aszpartám']);
  });

  it('a régi mentésnél üres lista', () => {
    expect(parseProfile(JSON.stringify({ gluten: true })).people[0].custom).toEqual([]);
    expect(parseProfile(null).people[0].custom).toEqual([]);
  });
});
