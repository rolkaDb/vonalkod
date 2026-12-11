/**
 * Adalékanyagok, amelyeket a szűrők és a saját lista név szerint is ismernek.
 *
 * Szándékosan nem a teljes E-szám-lista: csak az, amire szűrő épül, és néhány
 * gyakran keresett adalék. Minden másnál az E-szám maga és az OpenFoodFacts
 * `additives_tags` mezője dolgozik – az OFF a nevekből is felismeri az
 * adalékot, így a hiányzó nevek nagy részét ő pótolja.
 *
 * Az `aliases` normalizált (ékezet nélküli, kisbetűs) kifejezések; a többszavas
 * alak egymás utáni szavakra illeszkedik, így a kötőjeles „nátrium-glutamát”
 * is egyezik a „natrium glutamat” alakkal.
 */
export type Additive = {
  /** Kisbetűs E-szám, pl. `e951`. */
  code: string;
  /** Magyar név a megjelenítéshez. */
  name: string;
  aliases: string[];
};

export const ADDITIVES: Additive[] = [
  // --- Fenilalanin-forrás (EU: „fenilalaninforrást tartalmaz”) ---
  { code: 'e951', name: 'aszpartám', aliases: ['aszpartam', 'aspartam', 'aspartame'] },
  {
    code: 'e962',
    name: 'aszpartám-aceszulfám só',
    aliases: ['aszpartam aceszulfam', 'aspartame acesulfame', 'aspartam acesulfam'],
  },

  // --- A hat figyelmeztetéses színezék (EU 1333/2008, V. melléklet) ---
  { code: 'e102', name: 'tartrazin', aliases: ['tartrazin', 'tartrazine'] },
  {
    code: 'e104',
    name: 'kinolinsárga',
    aliases: ['kinolinsarga', 'kinolin sarga', 'quinoline yellow', 'chinolingelb'],
  },
  {
    code: 'e110',
    name: 'narancssárga FCF',
    aliases: ['narancssarga fcf', 'sunset yellow', 'gelborange s'],
  },
  { code: 'e122', name: 'azorubin', aliases: ['azorubin', 'azorubine', 'karmazsin', 'carmoisine'] },
  {
    code: 'e124',
    name: 'neukokcin',
    aliases: ['neukokcin', 'ponceau 4r', 'cochenillerot a'],
  },
  { code: 'e129', name: 'alluravörös AC', aliases: ['alluravoros', 'allura red', 'allurarot'] },

  // --- Édesítőszerek ---
  { code: 'e420', name: 'szorbit', aliases: ['szorbit', 'szorbitol', 'sorbit', 'sorbitol'] },
  { code: 'e421', name: 'mannit', aliases: ['mannit', 'mannitol'] },
  { code: 'e950', name: 'aceszulfám-K', aliases: ['aceszulfam', 'acesulfam', 'acesulfame'] },
  { code: 'e952', name: 'ciklamát', aliases: ['ciklamat', 'cyclamat', 'cyclamate'] },
  { code: 'e953', name: 'izomalt', aliases: ['izomalt', 'isomalt'] },
  { code: 'e954', name: 'szacharin', aliases: ['szacharin', 'saccharin'] },
  { code: 'e955', name: 'szukralóz', aliases: ['szukraloz', 'sucralose', 'sukralose'] },
  { code: 'e957', name: 'taumatin', aliases: ['taumatin', 'thaumatin'] },
  { code: 'e959', name: 'neoheszperidin-DC', aliases: ['neoheszperidin', 'neohesperidin'] },
  {
    code: 'e960',
    name: 'szteviol-glikozidok',
    aliases: ['szteviol', 'steviol', 'stevia', 'sztevia'],
  },
  { code: 'e961', name: 'neotám', aliases: ['neotam', 'neotame'] },
  { code: 'e964', name: 'poliglicitszirup', aliases: ['poliglicit', 'polyglycitol'] },
  { code: 'e965', name: 'maltit', aliases: ['maltit', 'maltitol'] },
  { code: 'e966', name: 'laktit', aliases: ['laktit', 'lactitol', 'laktitol'] },
  { code: 'e967', name: 'xilit', aliases: ['xilit', 'xylit', 'xylitol'] },
  { code: 'e968', name: 'eritrit', aliases: ['eritrit', 'erythrit', 'erythritol'] },
  { code: 'e969', name: 'advantám', aliases: ['advantam', 'advantame'] },

  // --- Ízfokozó glutamátok ---
  { code: 'e620', name: 'glutaminsav', aliases: ['glutaminsav', 'glutamic acid', 'glutaminsaure'] },
  {
    code: 'e621',
    name: 'nátrium-glutamát',
    aliases: [
      'natrium glutamat',
      'mononatrium glutamat',
      'mononatriumglutamat',
      'natriumglutamat',
      'monosodium glutamate',
      'sodium glutamate',
    ],
  },
  { code: 'e622', name: 'kálium-glutamát', aliases: ['kalium glutamat', 'potassium glutamate'] },
  {
    code: 'e623',
    name: 'kalcium-diglutamát',
    aliases: ['kalcium diglutamat', 'calcium diglutamate', 'calcium glutamate'],
  },
  {
    code: 'e624',
    name: 'ammónium-glutamát',
    aliases: ['ammonium glutamat', 'ammonium glutamate'],
  },
  {
    code: 'e625',
    name: 'magnézium-diglutamát',
    aliases: ['magnezium diglutamat', 'magnesium diglutamate', 'magnesium glutamate'],
  },

  // --- Gyakran keresettek, szűrő nélkül (a saját listához) ---
  { code: 'e120', name: 'kárminsav', aliases: ['karmin', 'carmine', 'karminsav', 'cochineal', 'kosenil'] },
  { code: 'e171', name: 'titán-dioxid', aliases: ['titan dioxid', 'titanium dioxide', 'titandioxid'] },
  { code: 'e211', name: 'nátrium-benzoát', aliases: ['natrium benzoat', 'sodium benzoate'] },
  { code: 'e250', name: 'nátrium-nitrit', aliases: ['natrium nitrit', 'sodium nitrite', 'natriumnitrit'] },
  { code: 'e252', name: 'kálium-nitrát', aliases: ['kalium nitrat', 'potassium nitrate'] },
  { code: 'e407', name: 'karragén', aliases: ['karragen', 'carrageenan', 'carrageen'] },
  { code: 'e441', name: 'zselatin', aliases: ['zselatin', 'gelatin', 'gelatine'] },
  { code: 'e904', name: 'sellak', aliases: ['sellak', 'shellac', 'schellack'] },
];

const BY_CODE = new Map(ADDITIVES.map((additive) => [additive.code, additive]));

/** `E621`, `e 621`, `E-160a` → `e621` / `e160a`; ha nem E-szám, `null`. */
export function parseECode(raw: string): string | null {
  const match = /^\s*e\s*-?\s*(\d{3,4})\s*([a-z])?\s*$/i.exec(raw);
  return match ? `e${match[1]}${(match[2] ?? '').toLowerCase()}` : null;
}

export function additiveByCode(code: string): Additive | null {
  return BY_CODE.get(code) ?? null;
}

/** Az E-szám OpenFoodFacts-címkéje: `e621` → `en:e621`. */
export function additiveTag(code: string): string {
  return `en:${code}`;
}

/**
 * Egyezik-e egy OFF-címke a keresett E-számmal. Az `e160` a `e160a`–`e160e`
 * változatokat is lefedi; a `e160a` csak önmagát.
 */
export function tagMatchesCode(tag: string, code: string): boolean {
  if (!tag.startsWith('en:')) return false;
  const tagCode = tag.slice(3);
  if (tagCode === code) return true;
  return /\d$/.test(code) && tagCode.startsWith(code) && /^[a-z]/.test(tagCode.slice(code.length));
}
