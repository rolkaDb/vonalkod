/**
 * Az EU-ban kötelezően jelölt 14 allergén, két étrendi preferencia és négy
 * adalékanyag-csoport. A tejet
 * két kulcs fedi: `lactose` (laktózérzékenység) és `milk` (tejfehérje-allergia).
 *
 * A `lactose` kulcs szándékosan maradt a régi nevén (nem `milk`): az első
 * verzió ezen a néven mentette a profilt és a saját jegyzeteket, átnevezéssel
 * némán elveszne a felhasználó beállítása.
 */
export type DietKey =
  | 'gluten'
  | 'lactose'
  | 'milk'
  | 'egg'
  | 'peanut'
  | 'nuts'
  | 'soy'
  | 'fish'
  | 'crustacean'
  | 'mollusc'
  | 'celery'
  | 'mustard'
  | 'sesame'
  | 'sulphite'
  | 'lupin'
  | 'vegan'
  | 'vegetarian'
  | 'phenylalanine'
  | 'colours'
  | 'sweetener'
  | 'glutamate';

/** A megjelenítés sorrendje is ez – a gyakoribbak elöl. */
export const DIET_KEYS: DietKey[] = [
  'gluten',
  'lactose',
  'milk',
  'egg',
  'peanut',
  'nuts',
  'soy',
  'sesame',
  'fish',
  'crustacean',
  'mollusc',
  'celery',
  'mustard',
  'sulphite',
  'lupin',
  'vegan',
  'vegetarian',
  'phenylalanine',
  'colours',
  'sweetener',
  'glutamate',
];

export type DietSwitches = Record<DietKey, boolean>;

/** Amire egy ember ítélete épül: a szűrői, a saját listája és a szigorú mód. */
export type DietProfile = {
  /** Amit figyeltet. */
  diets: DietSwitches;
  /**
   * Szigorú mód: a „nyomokban tartalmazhatja" is tiltásnak számít.
   * Cöliákiásoknál és súlyos allergiánál a nyomnyi mennyiség is kizáró.
   */
  strict: boolean;
  /**
   * Saját kerülendő szavak (pl. „pálmaolaj", „aszpartám"), ahogy a felhasználó
   * beírta. Üres lista = nincs saját szűrő.
   */
  custom: string[];
};

/**
 * Egy családtag (vagy maga a felhasználó). Mindenkinek saját szűrői vannak:
 * a gyerek tejfehérje-allergiás, az anya gluténérzékeny – egy beolvasás
 * mindkettőjükről dönt.
 */
export type Person = DietProfile & {
  /** Állandó azonosító – a név átnevezhető, ez nem. */
  id: string;
  name: string;
  /**
   * Figyelünk-e rá a beolvasásnál. Ha ma csak a gyereknek vásárolsz, a
   * többiek kikapcsolhatók, és nem pirosítanak be fölöslegesen.
   */
  active: boolean;
};

export const MAX_PEOPLE = 6;
export const PERSON_NAME_MAX = 20;

/**
 * Az app teljes beállítása. Egyetlen személynél a felület pontosan olyan,
 * mintha nem is lennének profilok.
 */
export type Profile = {
  people: Person[];
  /** Hangos visszajelzés – a telefon beállítása, nem személyé. Alapból ki. */
  speak: boolean;
};

/**
 * Csak a glutén és a tej van alapból bekapcsolva. Mind a 21 bekapcsolva
 * használhatatlan zajt adna, és az első verzió felhasználói is ezt a kettőt
 * várják – az ő mentett profiljuk így változatlan marad.
 */
export const DEFAULT_DIETS: DietSwitches = {
  gluten: true,
  lactose: true,
  milk: false,
  egg: false,
  peanut: false,
  nuts: false,
  soy: false,
  fish: false,
  crustacean: false,
  mollusc: false,
  celery: false,
  mustard: false,
  sesame: false,
  sulphite: false,
  lupin: false,
  vegan: false,
  vegetarian: false,
  phenylalanine: false,
  colours: false,
  sweetener: false,
  glutamate: false,
};

/** Az első (és sokaknál egyetlen) személy. */
export const DEFAULT_PERSON: Person = {
  id: 'en',
  name: 'Én',
  diets: DEFAULT_DIETS,
  strict: false,
  custom: [],
  active: true,
};

export const DEFAULT_PROFILE: Profile = {
  people: [DEFAULT_PERSON],
  speak: false,
};

/**
 * `safe`    – az adatok szerint nincs benne
 * `caution` – nyomokban tartalmazhatja, vagy bizonytalan összetevő (pl. zab)
 * `unknown` – nincs elég adat az OpenFoodFactsben, NEM azonos a „mentes"-sel
 * `unsafe`  – tartalmazza
 */
export type Verdict = 'safe' | 'caution' | 'unknown' | 'unsafe';

/**
 * Honnan származik az ítélet. Ezt végig kell vezetni a felületig: adat és saját
 * feltételezés között egy pillantásból látszania kell a különbségnek, különben
 * hónapokkal később a felhasználó a saját tippjét nézi tényadatnak.
 *
 * A `translation` ugyanezért külön érték: gépi fordításon alapuló ítélet
 * továbbra is az adatbázis szövegéből származik, de egy fordítási hiba
 * beleeshet — a felhasználónak látnia kell, hogy nem az eredetit olvastuk.
 */
export type FindingSource = 'data' | 'note' | 'translation';

/** Egy találat helye az EREDETI összetevő-szövegben, a kiemeléshez. */
export type Evidence = {
  text: string;
  start: number;
  end: number;
};

/**
 * Mire vonatkozik egy ítélet: egy beépített szűrőre, vagy a felhasználó saját
 * kerülendő szavaira (`custom`). Az utóbbi nem étrend, ezért nincs a
 * `DietKey`-ek között: nem kapcsolható, nincs rá jegyzet és előzményszűrő.
 */
export type FindingKey = DietKey | 'custom';

export type Finding = {
  diet: FindingKey;
  verdict: Verdict;
  /** Rövid magyar indoklás, ez jelenik meg a kártyán. */
  reason: string;
  /** A konkrét találatok (összetevő-szavak vagy OFF-címkék), amikre az ítélet épül. */
  evidence: string[];
  /** Csak összetevő-szövegből származó találatoknál van kitöltve. */
  spans: Evidence[];
  source: FindingSource;
};

/**
 * Gépi fordítás az összetevő-szövegről, ha az eredetit nem értjük.
 *
 * A `traces` szándékosan külön mező: a „nyomokban tartalmazhat" rész más
 * ítéletet érdemel (`caution`), mint amit a termék ténylegesen tartalmaz
 * (`unsafe`). Ha egyben hagynánk, minden nyomnyi allergén tiltássá válna.
 */
export type Translation = {
  /** Amit a termék ténylegesen tartalmaz, magyarra fordítva. */
  text: string;
  /** A „nyomokban tartalmazhat" rész magyarul, ha volt ilyen. */
  traces: string | null;
  /** Melyik nyelvről fordítottunk – `null`, ha az adatbázis sem jelölte. */
  fromLang: string | null;
  at: string;
};

export type Product = {
  code: string;
  name: string | null;
  brand: string | null;
  imageUrl: string | null;
  quantity: string | null;
  /** OpenFoodFacts `allergens_tags`, pl. `en:gluten` */
  allergenTags: string[];
  /** OpenFoodFacts `traces_tags` – a „nyomokban tartalmazhat" rész */
  traceTags: string[];
  /** OpenFoodFacts `labels_tags`, pl. `en:gluten-free` */
  labelTags: string[];
  /** OpenFoodFacts `ingredients_analysis_tags`, pl. `en:non-vegan` */
  analysisTags: string[];
  /**
   * OpenFoodFacts `additives_tags`, pl. `en:e951`. Az OFF az összetevő-szövegből
   * ismeri fel az adalékanyagokat, a nevükből is („aszpartám” → E951).
   */
  additiveTags: string[];
  ingredientsText: string | null;
  /**
   * Melyik nyelven van az összetevő-szöveg, amit ténylegesen használunk.
   * Ha ezt a nyelvet a szótár nem ismeri, nem mondhatjuk, hogy „mentes" –
   * a hallgatásunk ilyenkor nem bizonyíték, csak értetlenség.
   */
  ingredientsLang: string | null;
  /**
   * Gépi fordítás, ha az eredeti nyelvet nem értjük. `null`, amíg nem kértünk
   * fordítást, vagy ha nem sikerült – ilyenkor marad a mai `unknown` ítélet.
   */
  translation: Translation | null;
};
