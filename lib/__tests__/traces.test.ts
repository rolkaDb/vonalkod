import { evaluate, evaluateDiet, overallVerdict } from '../diet';
import { splitTraces } from '../traces';
import { DEFAULT_PERSON, DietKey, DietProfile, Product } from '../types';

function product(ingredientsText: string, lang: string | null = 'hu'): Product {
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
    ingredientsText,
    ingredientsLang: lang,
    translation: null,
  };
}

function verdict(text: string, diet: DietKey, lang: string | null = 'hu') {
  return evaluateDiet(product(text, lang), diet).verdict;
}

function profile(custom: string[], strict = false): DietProfile {
  const diets = { ...DEFAULT_PERSON.diets, gluten: false, lactose: false };
  return { ...DEFAULT_PERSON, diets, custom, strict };
}

describe('splitTraces', () => {
  it('a két kimenet hossza egyezik a bemenetével – a kiemelés így a helyére kerül', () => {
    const text = 'Összetevők: búzaliszt, cukor. Nyomokban tejet tartalmazhat.';
    const { main, traces, found } = splitTraces(text);

    expect(found).toBe(true);
    expect(main).toHaveLength(text.length);
    expect(traces).toHaveLength(text.length);
    expect(main).toContain('búzaliszt');
    expect(main).not.toContain('tejet');
    expect(traces.trim()).toBe('Nyomokban tejet tartalmazhat.');
  });

  it('nyomokban-rész nélkül a szöveg érintetlen', () => {
    const text = 'Búzaliszt, cukor, tej.';
    expect(splitTraces(text)).toEqual({ main: text, traces: '', found: false });
  });

  it('a tizedespont nem mondathatár', () => {
    const { main } = splitTraces('Kakaó 2.5%, tej. Nyomokban mogyorót tartalmazhat.');
    expect(main).toContain('Kakaó 2.5%, tej.');
  });
});

describe('nyomokban-rész a magyar szövegen belül', () => {
  /** A validálás során talált valódi termék (Bio Knusper Müsli). */
  const muesli =
    'Összetevők: 47% teljes kiőrlésű zabpehely, 14% teljes kiőrlésű búzapehely, glükózszirup, ' +
    'nádcukor, napraforgóolaj, kókuszreszelék, méz, tengeri só. Ellenőrzött ökológiai ' +
    'gazdálkodásból származó összetevő. Földimogyorót, dióféléket (mogyoró, mandula, dió, ' +
    'kesudió), tejet, szóját, szezámmagot, mustárt és csillagfürtöt tartalmazhat.';

  it('a mondat végi „…tartalmazhat” felsorolás nyomnyi, nem összetevő', () => {
    expect(verdict(muesli, 'milk')).toBe('caution');
    expect(verdict(muesli, 'lactose')).toBe('caution');
    expect(verdict(muesli, 'soy')).toBe('caution');
    expect(verdict(muesli, 'peanut')).toBe('caution');
    expect(verdict(muesli, 'sesame')).toBe('caution');
  });

  it('a valódi összetevő ettől még tiltás marad', () => {
    expect(verdict(muesli, 'gluten')).toBe('unsafe');
  });

  it('a „Nyomokban … tartalmazhat” mondat', () => {
    const text = 'Búzaliszt, cukor, növényi olaj. Nyomokban tejet és tojást tartalmazhat.';
    expect(verdict(text, 'milk')).toBe('caution');
    expect(verdict(text, 'egg')).toBe('caution');
    expect(verdict(text, 'gluten')).toBe('unsafe');
  });

  it('a mondaton belüli „nyomokban” csak onnantól számít', () => {
    const text = 'tej, cukor, nyomokban mogyoró';
    expect(verdict(text, 'milk')).toBe('unsafe');
    expect(verdict(text, 'nuts')).toBe('caution');
  });

  it('az üzemre vonatkozó mondat nyomnyi', () => {
    const text = 'Rizs, só. Az üzemben földimogyorót is feldolgoznak.';
    expect(verdict(text, 'peanut')).toBe('caution');
  });

  it('a „Szóját és gluténtartalmú gabonaféléket tartalmazhat” mondat', () => {
    const text = 'Ivóvíz, 2,3% mandulapaszta, tengeri só. Szóját és gluténtartalmú gabonaféléket tartalmazhat.';
    expect(verdict(text, 'soy')).toBe('caution');
    expect(verdict(text, 'gluten')).toBe('caution');
  });

  it('a nyomokban-részben lévő zab is nyomnyi', () => {
    expect(verdict('Rizsliszt. Nyomokban zabot tartalmazhat.', 'gluten')).toBe('caution');
  });

  it('a kiemelés az eredeti szövegben a nyomokban-rész szavára mutat', () => {
    const text = 'Rizs, cukor. Nyomokban tejet tartalmazhat.';
    const finding = evaluateDiet(product(text), 'milk');
    expect(finding.spans).toHaveLength(1);
    const span = finding.spans[0];
    expect(text.slice(span.start, span.end)).toBe('tejet');
  });

  it('szigorú módban a nyomnyi is tiltás', () => {
    const text = 'Rizs. Nyomokban pálmaolajat tartalmazhat.';
    expect(overallVerdict(evaluate(product(text), profile(['pálmaolaj'])))).toBe('caution');
    expect(overallVerdict(evaluate(product(text), profile(['pálmaolaj'], true)))).toBe('unsafe');
  });
});

describe('óvatossági elv: kétes esetben nem választunk le', () => {
  it('az „Összetevők:” mondat akkor sem lesz nyomnyi, ha „tartalmazhat”-tal végződik', () => {
    const text = 'Összetevők: búzaliszt, cukor, tej, mogyorót tartalmazhat';
    expect(verdict(text, 'milk')).toBe('unsafe');
    expect(verdict(text, 'gluten')).toBe('unsafe');
  });

  it('hosszú, mondathatár nélküli szöveget nem nyel el a mondat végi alak', () => {
    const text =
      'búzaliszt, cukor, növényi zsír (pálma, repce), sovány tejpor, kakaópor, glükózszirup, ' +
      'emulgeálószer (szójalecitin), térfogatnövelő szerek, só, aroma, tojáspor, vaj, ' +
      'tejsavópor, karamellizált cukor, mogyorót tartalmazhat';
    expect(verdict(text, 'milk')).toBe('unsafe');
  });

  it('a rövid, egymagában álló „X-et tartalmazhat” szöveg nyomnyi', () => {
    expect(verdict('Tejet és tojást tartalmazhat.', 'milk')).toBe('caution');
  });
});

describe('más nyelveken', () => {
  it('angol: „may contain … traces” és „may contain traces of”', () => {
    expect(verdict('100% integral oat flakes, may contain soy traces,', 'soy', 'en')).toBe('caution');
    expect(verdict('Ingredients: rice, salt. May contain traces of milk.', 'milk', 'en')).toBe(
      'caution',
    );
  });

  it('olasz: „Può contenere tracce di latte”', () => {
    const text = 'Farina di segale, lievito, sale. Può contenere tracce di latte e semi di sesamo.';
    expect(verdict(text, 'milk', 'it')).toBe('caution');
    expect(verdict(text, 'sesame', 'it')).toBe('caution');
  });

  it('francia: „Peut contenir des traces”', () => {
    const text = "Flocons d'avoine, sucre. Peut contenir des traces d'arachides et de lait.";
    expect(verdict(text, 'milk', 'fr')).toBe('caution');
  });

  it('német: „Kann Spuren von Milch enthalten”', () => {
    expect(verdict('Reis, Salz. Kann Spuren von Milch enthalten.', 'milk', 'de')).toBe('caution');
  });
});

describe('saját lista', () => {
  it('a nyomokban-részben talált saját szó „Óvatosan”, kiemeléssel', () => {
    const text = 'Víz, cukor. Nyomokban pálmaolajat tartalmazhat.';
    const findings = evaluate(product(text), profile(['pálmaolaj']));
    const custom = findings.find((finding) => finding.diet === 'custom')!;

    expect(custom.verdict).toBe('caution');
    expect(text.slice(custom.spans[0].start, custom.spans[0].end)).toBe('pálmaolajat');
  });
});

describe('szulfit az összetett nevekben', () => {
  it.each([
    ['wheat flour, salt, sodium metabisulfite', 'en'],
    ['búzaliszt, nátrium-metabiszulfit', 'hu'],
    ['Weizenmehl, Natriumdisulfit', 'de'],
    ['szőlőlé, kálium-biszulfit', 'hu'],
  ])('%s', (text, lang) => {
    expect(verdict(text, 'sulphite', lang)).toBe('unsafe');
  });

  it('a szulfitmentes jelölés nem találat', () => {
    expect(verdict('szőlőlé, szulfitmentes', 'sulphite')).not.toBe('unsafe');
  });
});

/** A valódi termékeken végzett mérésben talált szótárhiányok. */
describe('szótár-javítások a mérésből', () => {
  it.each([
    ['farine de blé, sucre', 'gluten', 'fr'],
    ['EMULGATOR: LECYTYNA SOJOWA', 'soy', 'pl'],
    ['EMULGÁTOR SÓJOVÝ LECITIN', 'soy', 'cs'],
    ['Zucker, Hühnervolleipulver', 'egg', 'de'],
    ['Zucker, Hühnereigelb', 'egg', 'de'],
    ['Frischkäse, Speisesalz', 'milk', 'de'],
    ['Frischkäse, Speisesalz', 'lactose', 'de'],
    ['substancja słodząca: glikozydy stewiolowe', 'sweetener', 'pl'],
  ])('%s → %s', (text, diet, lang) => {
    expect(verdict(text, diet as DietKey, lang)).toBe('unsafe');
  });

  it.each([
    ['farine de blé noir, sel', 'fr'],
    ['blend of spices, salt', 'en'],
    ['maltodextrin, salt', 'en'],
    ['édesítőszer (maltit), kakaó', 'hu'],
  ])('%s → nem gluténriasztás', (text, lang) => {
    expect(verdict(text, 'gluten', lang)).not.toBe('unsafe');
    expect(verdict(text, 'gluten', lang)).not.toBe('caution');
  });

  it('a „Milcheiweiß" tejfehérje, nem tojás', () => {
    expect(verdict('Zucker, Milcheiweiß', 'egg', 'de')).not.toBe('unsafe');
  });

  it('a maláta továbbra is óvatos', () => {
    expect(verdict('rizs, árpamaláta-kivonat', 'gluten')).not.toBe('safe');
    expect(verdict('rice, malt extract', 'gluten', 'en')).toBe('caution');
  });
});

describe('szótár-javítások a nagy mintából (1400 termék)', () => {
  it.each([
    ['szárított sárgabarack, víz, antioxidáns (kén-dioxid)', 'sulphite', 'hu'],
    ['vöröshagyma (kén-dioxidot tartalmaz), pasztinák', 'sulphite', 'hu'],
    ['dwutlenek siarki, cukier', 'sulphite', 'pl'],
    ['Sucre, OEUFS, huile de palme', 'egg', 'fr'],
    ['Œuf, huile de navette', 'egg', 'fr'],
    ['conservateur: lysozyme (œuf)', 'egg', 'fr'],
    ['aroma (vsebuje _jajca_), sol', 'egg', 'sl'],
    ['Filetto di merluzzo d\'Alaska', 'fish', 'it'],
    ['œufs de CABILLAUD fumés 25%', 'fish', 'fr'],
    ['Tomaten, Zwiebel, STAUDENSELLERIE', 'celery', 'de'],
    ['wzmacniacze smaku (glutaminian monosodowy)', 'glutamate', 'pl'],
  ])('%s → %s', (text, diet, lang) => {
    expect(verdict(text, diet as DietKey, lang)).toBe('unsafe');
  });

  it('a „Peut contenir œuf" nyomokban-rész', () => {
    expect(verdict('farine de blé, sucre. Peut contenir œuf.', 'egg', 'fr')).toBe('caution');
  });

  it('a kén-dioxid kiemelése mindkét szót lefedi', () => {
    const text = 'víz, antioxidáns (kén-dioxid)';
    const finding = evaluateDiet(product(text), 'sulphite');
    const hit = finding.spans[0];
    expect(text.slice(hit.start, hit.end)).toBe('kén-dioxid');
  });

  it.each([
    ['víz, szén-dioxid, cukor', 'sulphite', 'hu'],
    ['Mindestens haltbar bis: siehe Deckel', 'fish', 'de'],
    ['unter Schutzatmosphäre verpackt', 'milk', 'de'],
    ['tönkölypehely, a tetején szezámmag', 'milk', 'hu'],
    ['tönkölypehely, a tetején szezámmag', 'lactose', 'hu'],
  ])('%s → nem %s', (text, diet, lang) => {
    expect(verdict(text, diet as DietKey, lang)).toBe('safe');
  });
});

describe('üzem-mondat a régió nyelvein', () => {
  it.each([
    ['białka mleka, cukier. Wyprodukowano w zakładzie przetwarzającym jaja, soje i składniki zawierające dwutlenek siarki.', 'sulphite', 'pl'],
    ['białka mleka, cukier. Wyprodukowano w zakładzie przetwarzającym jaja, soje.', 'egg', 'pl'],
    ['Zucker, Kakaobutter. Hergestellt in einem Betrieb, der auch Erdnüsse verarbeitet.', 'peanut', 'de'],
    ['cukr, kakao. Vyrobeno v provozu, kde se zpracovává sója.', 'soy', 'cs'],
  ])('%s → %s óvatos', (text, diet, lang) => {
    expect(verdict(text, diet as DietKey, lang)).toBe('caution');
  });
});
