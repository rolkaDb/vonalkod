import { canReadIngredients, evaluateWithNote } from '../diet';
import { DEFAULT_PERSON, Product } from '../types';

/**
 * A fordító címét a modul betöltéskor olvassa ki a környezetből, ezért minden
 * tesztnél frissen töltjük be, a cím beállítása után.
 */
function loadTranslate(url = 'https://example.test/webhook/osszetevok') {
  process.env.EXPO_PUBLIC_N8N_URL = url;
  let mod!: typeof import('../translate');
  jest.isolateModules(() => {
    mod = require('../translate');
  });
  return mod;
}

function product(overrides: Partial<Product> = {}): Product {
  return {
    code: '7622201126131',
    name: 'Teszt praliné',
    brand: null,
    imageUrl: null,
    quantity: null,
    allergenTags: [],
    traceTags: [],
    labelTags: [],
    analysisTags: [],
    additiveTags: [],
    ingredientsText: null,
    ingredientsLang: 'el',
    translation: null,
    ...overrides,
  };
}

const GREEK = 'Ζάχαρη, βαμβακέλαιο, ορός γάλακτος σε σκόνη, φουντούκι (4%)';
const BULGARIAN = 'Пшенично брашно, захар, мляко на прах, сол';
const UKRAINIAN = 'Борошно пшеничне, цукор, молоко сухе';

const originalFetch = global.fetch;
const originalUrl = process.env.EXPO_PUBLIC_N8N_URL;

afterEach(() => {
  global.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_N8N_URL;
  else process.env.EXPO_PUBLIC_N8N_URL = originalUrl;
});

describe('görög és cirill betűs összetevőlista', () => {
  it('a szótár nem érti, akkor sem, ha a nyelvcímke latin betűs nyelvet mond', () => {
    for (const text of [GREEK, BULGARIAN, UKRAINIAN]) {
      expect(canReadIngredients(product({ ingredientsText: text, ingredientsLang: 'en' }))).toBe(
        false
      );
      expect(canReadIngredients(product({ ingredientsText: text, ingredientsLang: null }))).toBe(
        false
      );
    }
  });

  it('fordítást kér rá, ha be van állítva a fordító', () => {
    const { needsTranslation } = loadTranslate();
    expect(needsTranslation(product({ ingredientsText: GREEK }))).toBe(true);
    expect(needsTranslation(product({ ingredientsText: BULGARIAN, ingredientsLang: 'bg' }))).toBe(
      true
    );
  });

  it('fordító nélkül nem kér semmit', () => {
    const { needsTranslation } = loadTranslate('');
    expect(needsTranslation(product({ ingredientsText: GREEK }))).toBe(false);
  });

  it('a magyar listát nem küldi el', () => {
    const { needsTranslation } = loadTranslate();
    expect(
      needsTranslation(product({ ingredientsText: 'cukor, tejpor', ingredientsLang: 'hu' }))
    ).toBe(false);
  });

  it('a lefordított listán megtalálja a tejet és a nyomokban lévő búzát', async () => {
    const { translateIngredients } = loadTranslate();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        translatedText: 'Cukor, gyapotmagolaj, tejsavópor, mogyoró (4%)',
        translatedTraces: 'földimogyoró, búza',
        translatedAt: '2026-12-16T10:00:00.000Z',
      }),
    }) as unknown as typeof fetch;

    const greek = product({ ingredientsText: GREEK });
    const result = await translateIngredients(greek);
    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;

    // A kérésben csak a termékadat megy: vonalkód, nyelv, összetevő-szöveg.
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    expect(Object.keys(body).sort()).toEqual(['code', 'ingredientsText', 'lang']);

    // Ugyanazon az úton, mint a termékoldal: a fordítás a nem értett szöveg helyére lép.
    const findings = evaluateWithNote(
      { ...greek, translation: result.translation },
      null,
      DEFAULT_PERSON
    );
    const lactose = findings.find((f) => f.diet === 'lactose');
    const gluten = findings.find((f) => f.diet === 'gluten');
    expect(lactose?.verdict).toBe('unsafe');
    expect(lactose?.source).toBe('translation');
    expect(gluten?.verdict).toBe('caution');
  });

  it('ha a szolgáltatás nem boldogult, sikertelen, és nem talál ki semmit', async () => {
    const { translateIngredients } = loadTranslate();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: false, status: 'nem_fordithato', translatedText: null }),
    }) as unknown as typeof fetch;
    expect((await translateIngredients(product({ ingredientsText: GREEK }))).status).toBe(
      'failed'
    );
  });

  it('hálózati hibánál sikertelen, nem dob', async () => {
    const { translateIngredients } = loadTranslate();
    global.fetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
    expect((await translateIngredients(product({ ingredientsText: UKRAINIAN }))).status).toBe(
      'failed'
    );
  });
});
