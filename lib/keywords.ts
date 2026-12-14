import { DietKey, FindingKey } from './types';

export type KeywordSet = {
  /**
   * Biztos forrás. **Előtag-egyezés**: az összetevő-szónak ezzel kell KEZDŐDNIE.
   * Ez a magyar toldalékolás és összetett szavak miatt van így – a „buza" előtag
   * elkapja a búzalisztet, búzadarát, búzakeményítőt és a „búzát" ragozott alakot is.
   *
   * Az előtag-logika ráadásul véd is: a „mogyoróvaj" NEM akad fenn a „vaj" szón,
   * és a „szerecsendió" sem a „dió" szón, mert nem azzal kezdődik.
   */
  sources: string[];
  /** Bizonytalan forrás – ebből `caution` lesz, nem `unsafe`. */
  uncertain: string[];
  /**
   * Kivételek. Ha a szó ezzel kezdődik, nem találat – akkor sem, ha egy rövidebb
   * `sources` elemre illene. A leghosszabb egyezés nyer, így a „tejsav" kivétel,
   * de a nála hosszabb „tejsavo" (tejsavó) továbbra is találat marad.
   */
  exceptions: string[];
  /**
   * Kétszavas kivételek („előző szó + kulcsszó"), szintén előtag-egyezéssel.
   *
   * Ezek angol szövegben elkerülhetetlenek: a magyar összetett szavakat az
   * előtag-logika magától megvédi („kakaóvaj" nem kezdődik a „vaj"-jal), az
   * angol viszont különírja őket, így a „cocoa butter" és a „coconut milk"
   * tejtermékként akadna fenn.
   */
  phraseExceptions: string[];
  /**
   * Kétszavas források („előző szó + kulcsszó"), előtag-egyezéssel. Akkor kell,
   * ha a kötőjel két szóra bontja a nevet, és egyik fele sem árulkodó magában:
   * a „kén-dioxid" „kén" és „dioxid" lesz, a „dioxid" viszont a „szén-dioxid"
   * része is, a „kén" előtag pedig a „kenyér" szóra is illene.
   */
  phraseSources: string[];
  /**
   * **Bárhol** a szóban egyező kulcsszavak, nem csak az elején.
   *
   * A magyar és a német összetett szavakban a lényeg gyakran hátul van:
   * „tyúk**tojás**", „tehén**tej**", „Mager**milch**pulver". Az előtag-logika
   * ezeket elvből nem látja – mérésen ez volt a maradék hibák fő oka.
   *
   * Szándékosan rövid a lista: minden ide felvett szó megnöveli a téves
   * riasztás esélyét, ezért csak akkor kerül ide valami, ha az összetett
   * alakja gyakori ÉS a kivételei felsorolhatók (lásd „kókuszdió", „Buchweizen").
   */
  infixes: string[];
  /** OpenFoodFacts `allergens_tags` / `traces_tags` értékek. */
  allergenTags: string[];
  /**
   * E-számok (`e951`), amelyeket az OpenFoodFacts `additives_tags` mezőjében
   * keresünk. Az OFF a nevekből is felismeri az adalékot, így ez a szótár
   * hiányait is pótolja. Az `e960` a `e960a`… változatokat is lefedi.
   */
  additiveCodes: string[];
  /** OpenFoodFacts `labels_tags` értékek, amik gyártói mentességet igazolnak. */
  freeLabels: string[];
  /**
   * Ha ki van töltve, az ítélet **kizárólag** az OpenFoodFacts
   * `ingredients_analysis_tags` mezőjéből származik, kulcsszavazás nélkül.
   * A vegán/vegetáriánus besorolást az OFF már kiszámolja, ezt nem éri meg
   * és nem is lehet megbízhatóan újraszámolni szótárból.
   */
  analysis?: { bad: string[]; maybe: string[]; good: string[] };
};

/** Rövidítés: csak azt soroljuk fel, ami az adott allergénnél tényleg kell. */
function make(partial: Partial<KeywordSet> & Pick<KeywordSet, 'allergenTags'>): KeywordSet {
  return {
    sources: [],
    uncertain: [],
    exceptions: [],
    phraseExceptions: [],
    phraseSources: [],
    infixes: [],
    freeLabels: [],
    additiveCodes: [],
    ...partial,
  };
}

const GLUTEN = make({
  sources: [
    // magyar
    'buza', 'tonkoly', 'rozs', 'arpa', 'durum', 'tritikale', 'kuszkusz',
    'bulgur', 'gluten', 'siker', 'graham', 'kamut', 'szemolina',
    'zsemlemorzsa', 'panirmorzsa', 'kekszmorzsa', 'szejtan',
    // angol / nemzetközi címkék
    'wheat', 'spelt', 'rye', 'barley', 'triticale', 'couscous', 'semolina',
    'farro', 'breadcrumb', 'seitan',
    // A magyar polcokon sok terméknél az OpenFoodFactsben francia vagy német
    // az összetevő-szöveg (a magyar fordítást senki nem vitte fel).
    'froment', 'seigle', 'orge', 'epeautre',
    'ble',      // francia „blé" – a kivételek alább (blend, bleu…, „blé noir")
    'weizen', 'roggen', 'gerste', 'dinkel',
    // A régió nyelvei. Mérés szerint a magyar polcon lévő termékek ~13%-ánál
    // ezeken a nyelveken van az összetevő-szöveg az OpenFoodFactsben.
    'pszen', 'zyto', 'zytni', 'jeczmien', 'orkisz',          // lengyel
    'grau', 'secara',                                        // román
    'frumento', 'grano', 'segale', 'orzo', 'glutine',        // olasz
    'psenic', 'psenn', 'zito', 'jecmen', 'lepek', 'lepok', 'spalda', // cseh/szlovák
    'jecam', 'psenicn',                                      // horvát/szerb/szlovén
    'trigo', 'centeno', 'cebada', 'espelta',                 // spanyol
  ],
  uncertain: [
    // A zab önmagában gluténmentes, de a magyar piacon szinte mindig
    // gluténos gabonával közös üzemben dolgozzák fel.
    'zab', 'oat', 'avoine', 'hafer',
    'owies', 'owsian', 'ovaz', 'avena', 'oves', 'ovesn', 'zob',
    // A maláta legtöbbször árpából készül, de kukoricamaláta is létezik.
    'malata', 'malt', 'malz', 'slod', 'slad', 'malto',
  ],
  exceptions: [
    'rozsda',      // rozsdamentes acél – nem étel, de előfordul csomagolásszövegben
    'arpad',       // névelemek
    'buzavirag',   // búzavirág (dísz/aroma), nem gabona
    'granoturco',  // olaszul kukorica – nem a „grano" (búza)
    'granulat',    // granulátum
    'buchweizen',  // hajdina németül – NEM búza, pedig benne van a „weizen"
    'hajdinabuza',
    // A „ble" (francia búza) előtag ezekre ne akadjon fel.
    'blend', 'bleu', 'blet', 'bless', 'bleach',
    // A „malt" (maláta) előtagú, de gluténmentes anyagok: a búzából készült
    // maltodextrin az EU-ban mentes a gluténjelölés alól, a maltit
    // (édesítőszer) és a maltol (aroma) pedig nem maláta.
    'maltodex', 'maltit', 'maltol',
  ],
  // „blé noir" = hajdina franciául, nem búza.
  phraseExceptions: ['ble noir'],
  infixes: ['buza', 'weizen'],
  allergenTags: ['en:gluten'],
  freeLabels: ['en:gluten-free', 'en:no-gluten'],
});

/**
 * A tejtermékek szótára. Két étrend használja, a különbség csak a címkékben és a
 * „laktózmentes tej" kezelésében van:
 *
 * - **Laktóz** (laktózérzékenység): a laktózmentes tejtermék rendben van.
 * - **Tejfehérje** (tejfehérje-allergia): minden tejből készült összetevő
 *   tiltott, a laktózmentes tej, tejföl, sajt is – abban ugyanúgy benne van a
 *   tejfehérje. Itt a „laktózmentes" címke semmit nem old fel.
 */
const DAIRY_SOURCES = [
  // magyar – a „tej" előtag hozza a tejport, tejszínt, tejcukrot,
  // tejfehérjét, tejsavót, tejfölt, tejcsokoládét
  'tej', 'laktoz', 'vaj', 'sajt', 'joghurt', 'jogurt', 'kefir', 'turo',
  'kazein', 'savo', 'tejszin', 'mascarpone', 'ricotta', 'mozzarella',
  // Magyar összetett szavak, ahol a „tej" HÁTUL van – az előtag-logika
  // ezeket nem kapja el. Mérésen bukott meg rajta a Gouda („tehéntej").
  'tehentej', 'kecsketej', 'juhtej', 'bivalytej', 'anyatej',
  // Muszáj külön felvenni: hosszabb, mint a lentebbi „tejsav" kivétel,
  // és csak így nyeri meg vele szemben a leghosszabb-egyezés versenyt.
  'tejsavo',
  'parmezan', 'gorgonzola',
  // angol
  'milk', 'lactose', 'whey', 'casein', 'butter', 'cheese', 'cream',
  'yoghurt', 'yogurt', 'ghee', 'curd', 'dairy',
  // francia / német
  'lait', 'lactoserum', 'beurre', 'fromage', 'creme',
  'milch', 'laktose', 'molke', 'sahne', 'rahm', 'kase',
  // a régió nyelvei
  'mleko', 'mlecz', 'mleczn', 'smietan', 'maslo', 'serwatka', 'serek', 'serow', // lengyel
  'lapte', 'lactat', 'unt', 'branza', 'smantana',                    // román
  'latt', 'burro', 'formagg', 'panna', 'parmigiano',                 // olasz
  'mlieko', 'mleka', 'smetan', 'tvaroh', 'srvatka', 'syrovatka',     // cseh/szlovák
  'mlijeko', 'maslac', 'vrhnje', 'surutka',                          // horvát/szerb
  'lech', 'lacteo', 'mantequilla', 'queso', 'nata', 'suero',         // spanyol
];

const DAIRY_EXCEPTIONS = [
  // E270 tejsav: szinte mindig kukorica- vagy répacukor erjesztéséből
  // származik, nem tejből. A „tejsavo" (tejsavó) hosszabb, ezért az nyer.
  'tejsav', 'tejsavas', 'tejsavbakterium', 'tejsavkultura',
  'laitue',      // saláta franciául – nem „lait"
  'savoy',       // savoy cabbage (kelkáposzta) – nem „savó"
  'natamic',     // natamicin (E235) tartósítószer – nem a spanyol „nata"
  'unto',        // olaszul „kenve" – nem a román „unt" (vaj)
  'unter',       // németül „alatt" – szintén nem „unt"
  'tetej',       // „tetején" – a „tej" bárhol-egyezése miatt kell
  // Növényi „tejek" egybeírva. Ezek kellenek ahhoz, hogy a „tej"/„milch"
  // bárhol-egyezése ne riasszon rájuk.
  'kokusztej', 'mandulatej', 'zabtej', 'rizstej', 'szojatej', 'kokosztej',
  'kokosmilch', 'mandelmilch', 'sojamilch', 'hafermilch', 'reismilch',
  'kokosovomleko', 'mlekoodkokosa',
  // Szándékosan „sajtol", nem „sajto": a „sajtos" is a „sajto" előtaggal
  // kezdődik, azt viszont nem akarjuk kizárni.
  'sajtol',
];

const DAIRY_PHRASE_EXCEPTIONS = [
  // növényi zsiradékok – egyik sem tejtermék
  'cocoa butter', 'cacao butter', 'peanut butter', 'nut butter',
  'almond butter', 'cashew butter', 'shea butter', 'coconut butter',
  'sunflower butter', 'seed butter', 'apple butter',
  // növényi „tejek"
  'coconut milk', 'almond milk', 'soy milk', 'soya milk', 'oat milk',
  'rice milk', 'hemp milk', 'cashew milk', 'hazelnut milk', 'plant milk',
  'vegetable milk', 'coconut cream',
  'kakao vaj', 'novenyi tejszin',
];

const LACTOSE = make({
  sources: DAIRY_SOURCES,
  exceptions: DAIRY_EXCEPTIONS,
  phraseExceptions: [
    ...DAIRY_PHRASE_EXCEPTIONS,
    // A laktózmentes tejtermék laktózérzékenynek rendben van. A kivétel az
    // előző szót is nézi, előtag-egyezéssel: a „laktózmentes tejföl" és a
    // „laktosefreie Milch" is ide tartozik. Angolul szándékosan nincs ilyen:
    // a „free milk" előtt bármi állhat („sugar free milk" is).
    'laktozmentes tej', 'laktozmentes vaj', 'laktozmentes sajt',
    'laktozmentes joghurt', 'laktozmentes turo', 'laktozmentes kefir',
    'laktosefrei',
  ],
  infixes: ['tej', 'milch', 'kase'], // „Frischkäse", „Schmelzkäse"
  allergenTags: ['en:milk'],
  freeLabels: ['en:lactose-free', 'en:no-lactose', 'en:dairy-free', 'en:no-milk'],
});

const MILK = make({
  sources: DAIRY_SOURCES,
  exceptions: DAIRY_EXCEPTIONS,
  // Szándékosan NINCS benne a „laktózmentes tej": az is tej.
  phraseExceptions: DAIRY_PHRASE_EXCEPTIONS,
  infixes: ['tej', 'milch', 'kase'], // „Frischkäse", „Schmelzkäse"
  allergenTags: ['en:milk'],
  // Csak a valódi tejmentesség számít, a laktózmentesség nem.
  freeLabels: ['en:dairy-free', 'en:no-milk', 'en:no-dairy', 'en:milk-free'],
});

const EGG = make({
  sources: [
    'tojas', 'majonez', 'albumin', 'ovalbumin',
    'egg', 'albumen', 'mayonnaise',
    // A német „ei" előtag túl sok ártatlan szót elkapna (eingang, eis),
    // ezért csak a konkrét összetett alakok szerepelnek.
    'eier', 'eigelb', 'eiweiss', 'volleipulver',
    'oeuf',
    // Az „œ" egy betű, és a normalizálás egy betűt egyre cserél, így az „œuf"
    // „ouf" lesz. Az „Œufs" nagybetűs alakja is ide jut.
    'ouf',
    // a régió nyelvei
    'jajk', 'jaja', 'jaje', 'jajec', 'jajc',  // lengyel / horvát / szlovén („jajca")
    'vejce', 'vajec', 'vajic',         // cseh / szlovák
    'uovo', 'uova', 'albume',          // olasz
    'huevo', 'oua', 'albus',           // spanyol / román
  ],
  exceptions: ['eggplant'], // padlizsán – nem tojás
  // „tyúktojás"; németül „Hühnervolleipulver", „Hühnereigelb". Az „eiweiss"
  // szándékosan nincs itt: a „Milcheiweiß" tejfehérje, nem tojás.
  infixes: ['tojas', 'vollei', 'huhnerei', 'eigelb'],
  allergenTags: ['en:eggs'],
  freeLabels: ['en:egg-free'],
});

const PEANUT = make({
  sources: [
    // A magyar „mogyoró" kétértelmű (a földimogyoró és a mogyoró is), ezért
    // a „mogyorovaj" mindkét listán szerepel – inkább kétszer figyelmeztet.
    'foldimogyoro', 'mogyorovaj',
    'peanut', 'groundnut', 'arachis',
    'arachide', 'cacahuete', 'erdnuss',
    'arachi', 'arahid', 'arasid', 'orzeszk', 'kikiriki',
  ],
  allergenTags: ['en:peanuts'],
  freeLabels: [],
});

const NUTS = make({
  sources: [
    'dio', 'mandula', 'mogyoro', 'pisztacia', 'kesu', 'makadamia', 'pekan',
    'almond', 'hazelnut', 'walnut', 'cashew', 'pistachio', 'macadamia', 'pecan',
    'mandel', 'haselnuss', 'walnuss', 'pistazien',
    'amande', 'noisette', 'noix', 'pistache',
    // a régió nyelvei
    'orzech', 'migdal',                          // lengyel
    'orech', 'mandle', 'lieskov', 'liesko',      // cseh / szlovák
    'nocciol', 'mandorl', 'noci',                // olasz
    'almendra', 'avellana', 'nuez',              // spanyol
    'badem', 'lesnik',                           // horvát / szerb
    'migdale', 'alune',                          // román
  ],
  exceptions: [
    'nutmeg',       // szerecsendió – fűszer, nem diófélé
    'muskatnuss',
    'szerecsendio',
    'kokuszdio',    // a kókuszdió nem diófélé-allergén
    'kokosnuss',
    // Mérésen bukott ki: a „dio" előtag ezekre is illett, és riasztott
    // ásványvízre meg hagymakrémre. A „dió" túl rövid ahhoz, hogy a szó
    // belsejében is keressük – ezért nincs az `infixes` között.
    'dioxid', 'dioxide', 'diode',
  ],
  phraseExceptions: ['noix de coco'], // kókusz franciául – nem diófélé
  allergenTags: ['en:nuts'],
  freeLabels: [],
});

const SOY = make({
  sources: [
    'szoja', 'soy', 'soja', 'soia', 'sojin', 'tofu', 'edamame', 'tempeh', 'miso',
    'sojo', // lengyel „sojowa", cseh „sójový", szlovák „sójová"
  ],
  allergenTags: ['en:soybeans'],
  freeLabels: [],
});

const SESAME = make({
  sources: ['szezam', 'sesame', 'sesam', 'sezam', 'susan', 'ajonjoli', 'tahini', 'tahina'],
  allergenTags: ['en:sesame-seeds'],
  freeLabels: [],
});

const FISH = make({
  sources: [
    'hal', 'lazac', 'hering', 'szardella', 'pisztrang', 'harcsa', 'ponty', 'tonhal',
    // Fajtanevek – mérésen ezek hiányoztak leginkább (konzervek, halrudak).
    'makrel', 'makrela', 'szardin', 'sprot', 'sprattus', 'scomber', 'seelachs',
    'busa', 'tokehal', 'nilusi', 'pangasius', 'tilapia', 'sugerhal',
    'fish', 'anchov', 'tuna', 'salmon', 'sardine', 'herring',
    'fisch', 'lachs', 'thunfisch',
    'poisson', 'thon', 'saumon', 'anchois', 'cabillaud', 'maquereau', 'hareng',
    'kabeljau', 'dorsch',
    'ryba', 'ryby', 'rybn', 'losos', 'sledz',      // lengyel / cseh / szlovák
    'pesce', 'acciug', 'tonno', 'merluzz',         // olasz
    'pescado', 'atun', 'anchoa',                   // spanyol
    'riba', 'ribl',                                // horvát / szerb
  ],
  exceptions: [
    // A „hal" előtag ártatlan szavakat is elkapna.
    'halloumi', 'halva', 'halogen',
    'haltbar',      // németül „eltartható" – minden német címkén ott van
  ],
  allergenTags: ['en:fish'],
  freeLabels: [],
});

const CRUSTACEAN = make({
  sources: [
    // A magyar „rák" előtag a „rakott" és „raktár" szavakra is illene,
    // ezért csak a konkrét fajtanevek szerepelnek.
    'rakfele', 'garnela', 'homar', 'languszta',
    'shrimp', 'prawn', 'crab', 'lobster', 'crayfish', 'crustacean',
    'garnele', 'hummer', 'crevette', 'homard',
  ],
  allergenTags: ['en:crustaceans'],
  freeLabels: [],
});

const MOLLUSC = make({
  sources: [
    'kagylo', 'tintahal', 'polip', 'csiga', 'osztriga',
    'mussel', 'clam', 'oyster', 'squid', 'octopus', 'snail', 'scallop', 'calamari',
    'muschel', 'tintenfisch', 'auster',
    'huitre', 'calamar', 'escargot',
  ],
  allergenTags: ['en:molluscs'],
  freeLabels: [],
});

const CELERY = make({
  sources: ['zeller', 'celer', 'celery', 'celeriac', 'sellerie', 'celeri', 'seler', 'telina', 'sedano', 'apio'],
  infixes: ['sellerie'], // „Staudensellerie", „Knollensellerie"
  allergenTags: ['en:celery'],
  freeLabels: [],
});

const MUSTARD = make({
  sources: [
    'mustar', 'mustard', 'senf', 'moutarde',
    'gorczyc', 'musztard', 'senape', 'horcic', 'horcica', 'mostaza', 'gorusic',
  ],
  allergenTags: ['en:mustard'],
  freeLabels: [],
});

const SULPHITE = make({
  sources: [
    'szulfit', 'kendioxid',
    'sulphite', 'sulfite', 'sulphur', 'sulfur', 'sulfureux', 'schwefel',
    'siarczyn', 'solfit', 'siric', 'sulfit', 'sumpor',
    'siark', // lengyel „dwutlenek siarki" (kén-dioxid); a szulfát „siarczan", az nem illik rá
    // A szulfitok E-számai. Ez a legpontosabb jel: a „szén-dioxid" nem
    // keveredik bele, mert az más E-számon fut.
    'e220', 'e221', 'e222', 'e223', 'e224', 'e226', 'e227', 'e228',
  ],
  // „kén-dioxid", „kén-dioxidot tartalmaz" – kötőjellel két szó lesz belőle.
  phraseSources: ['ken dioxid'],
  // Az összetett nevekben a szulfit a szó belsejében áll: nátrium-metabiszulfit,
  // sodium metabisulfite, Natriumdisulfit, kálium-biszulfit.
  infixes: ['szulfit', 'sulfit', 'sulphit'],
  allergenTags: ['en:sulphur-dioxide-and-sulphites'],
  additiveCodes: ['e220', 'e221', 'e222', 'e223', 'e224', 'e226', 'e227', 'e228'],
  freeLabels: [],
});

const LUPIN = make({
  sources: ['csillagfurt', 'lupin', 'lupine'],
  allergenTags: ['en:lupin'],
  freeLabels: [],
});

const VEGAN = make({
  allergenTags: [],
  freeLabels: ['en:vegan'],
  analysis: { bad: ['en:non-vegan'], maybe: ['en:maybe-vegan'], good: ['en:vegan'] },
});

const VEGETARIAN = make({
  allergenTags: [],
  freeLabels: ['en:vegetarian'],
  analysis: {
    bad: ['en:non-vegetarian'],
    maybe: ['en:maybe-vegetarian'],
    good: ['en:vegetarian'],
  },
});

// --- Adalékanyagok -----------------------------------------------------------
//
// Nem „káros / nem káros" besorolás: mindegyik csoport mögött vagy az EU
// jelölési szabálya áll, vagy egy egyértelmű étrendi döntés. Az E-szám a
// legpontosabb jel; a nevek a magyar és a gyakori idegen alakok.

/**
 * Fenilketonúria. Az EU az aszpartámos termékre kötelezően kiírja: „fenil-
 * alaninforrást tartalmaz" – ezt a mondatot is felismerjük.
 */
const PHENYLALANINE = make({
  sources: ['e951', 'e962', 'aszpartam', 'aspartam', 'fenilalanin', 'phenylalanin'],
  allergenTags: [],
  additiveCodes: ['e951', 'e962'],
});

/**
 * A hat színezék, amelyre az EU 1333/2008 rendelet kötelező figyelmeztetést ír
 * elő („hátrányosan befolyásolhatja a gyermekek tevékenységét és figyelmét").
 */
const COLOURS = make({
  sources: [
    'e102', 'e104', 'e110', 'e122', 'e124', 'e129',
    'tartrazin', 'kinolinsarga', 'quinoline', 'chinolingelb',
    'sunset', 'gelborange', 'azorubin', 'karmazsin', 'carmoisin',
    'neukokcin', 'ponceau', 'alluravoros', 'allura',
  ],
  allergenTags: [],
  additiveCodes: ['e102', 'e104', 'e110', 'e122', 'e124', 'e129'],
});

const SWEETENER_CODES = [
  'e420', 'e421', 'e950', 'e951', 'e952', 'e953', 'e954', 'e955', 'e957',
  'e959', 'e960', 'e961', 'e962', 'e964', 'e965', 'e966', 'e967', 'e968', 'e969',
];

/** Az édesítőszerek, a cukoralkoholokkal (polioloké) együtt – jogilag ezek is azok. */
const SWEETENER = make({
  sources: [
    ...SWEETENER_CODES,
    'edesitoszer', 'sweetener', 'susstoff', 'edulcorant',
    'aszpartam', 'aspartam', 'aceszulfam', 'acesulfam', 'ciklamat', 'cyclamat',
    'szacharin', 'saccharin', 'sacharin', 'szukraloz', 'sucralos', 'sukralos',
    'taumatin', 'thaumatin', 'neoheszperidin', 'neohesperidin',
    'szteviol', 'steviol', 'stevia', 'sztevia', 'stewiol', 'neotam', 'advantam',
    'szorbit', 'sorbit', 'mannit', 'izomalt', 'isomalt', 'poliglicit', 'polyglycit',
    'maltit', 'laktit', 'lactit', 'xilit', 'xylit', 'eritrit', 'erythrit',
  ],
  exceptions: [
    'szorbitan', 'sorbitan',           // szorbitán-észterek: emulgeálószerek (E491–E495)
    'izomaltuloz', 'isomaltulos',      // izomaltulóz: cukor, nem édesítőszer
    'izomaltooligo', 'isomaltooligo',  // izomalto-oligoszacharid: rost
  ],
  allergenTags: [],
  additiveCodes: SWEETENER_CODES,
});

/** Az ízfokozó glutamátok (E620–E625). Az élesztőkivonat természetes glutamátja nem adalék. */
const GLUTAMATE = make({
  sources: [
    'e620', 'e621', 'e622', 'e623', 'e624', 'e625',
    'glutamat', 'diglutamat', 'glutaminsav', 'glutamic', 'glutaminsaure',
    'glutaminian', // lengyel „glutaminian monosodowy"
  ],
  // „Mononatriumglutamat", „nátriumglutamát" – egybeírva hátul a lényeg.
  infixes: ['glutamat'],
  allergenTags: [],
  additiveCodes: ['e620', 'e621', 'e622', 'e623', 'e624', 'e625'],
});

export const KEYWORDS: Record<DietKey, KeywordSet> = {
  gluten: GLUTEN,
  lactose: LACTOSE,
  milk: MILK,
  egg: EGG,
  peanut: PEANUT,
  nuts: NUTS,
  soy: SOY,
  sesame: SESAME,
  fish: FISH,
  crustacean: CRUSTACEAN,
  mollusc: MOLLUSC,
  celery: CELERY,
  mustard: MUSTARD,
  sulphite: SULPHITE,
  lupin: LUPIN,
  vegan: VEGAN,
  vegetarian: VEGETARIAN,
  phenylalanine: PHENYLALANINE,
  colours: COLOURS,
  sweetener: SWEETENER,
  glutamate: GLUTAMATE,
};

/** A beállítások képernyő ezek szerint csoportosít. */
export type DietGroup = 'common' | 'allergen' | 'preference' | 'additive';

export type DietLabel = {
  /** Rövid név a kapcsolókhoz és a kártyasorokhoz. */
  name: string;
  /** „…mentes" alak a gyártói címkéhez. */
  free: string;
  /** Tárgyeset: „nem találtunk <ezt>". */
  source: string;
  /** Egy mondat a beállítások képernyőn: mit fed le. */
  hint: string;
  emoji: string;
  group: DietGroup;
};

export const DIET_LABEL: Record<DietKey, DietLabel> = {
  gluten: {
    name: 'Glutén',
    free: 'gluténmentes',
    source: 'gluténforrást',
    hint: 'Búza, rozs, árpa, tönköly és társaik. A zabot óvatosnak jelöljük.',
    emoji: '🌾',
    group: 'common',
  },
  lactose: {
    name: 'Laktóz',
    free: 'laktózmentes',
    source: 'tejösszetevőt',
    hint: 'Laktózérzékenységhez: tej, tejtermékek, laktóz. A laktózmentes jelölésű termék rendben van.',
    emoji: '🥛',
    group: 'common',
  },
  milk: {
    name: 'Tejfehérje',
    free: 'tejmentes',
    source: 'tejösszetevőt',
    hint: 'Tejfehérje-allergiához: minden tejből készült összetevő, a laktózmentes tejtermék is.',
    emoji: '🐄',
    group: 'common',
  },
  egg: {
    name: 'Tojás',
    free: 'tojásmentes',
    source: 'tojást',
    hint: 'Tojás, tojáspor, tojásfehérje, majonéz.',
    emoji: '🥚',
    group: 'allergen',
  },
  peanut: {
    name: 'Földimogyoró',
    free: 'földimogyoró-mentes',
    source: 'földimogyorót',
    hint: 'Földimogyoró és mogyoróvaj. A diófélétől külön kezelve.',
    emoji: '🥜',
    group: 'allergen',
  },
  nuts: {
    name: 'Diófélék',
    free: 'diómentes',
    source: 'diófélét',
    hint: 'Dió, mandula, mogyoró, pisztácia, kesu, pekándió.',
    emoji: '🌰',
    group: 'allergen',
  },
  soy: {
    name: 'Szója',
    free: 'szójamentes',
    source: 'szóját',
    hint: 'Szója, szójalecitin, tofu, tempeh, miso.',
    emoji: '🫘',
    group: 'allergen',
  },
  sesame: {
    name: 'Szezám',
    free: 'szezámmentes',
    source: 'szezámot',
    hint: 'Szezámmag, szezámolaj, tahini.',
    emoji: '🥯',
    group: 'allergen',
  },
  fish: {
    name: 'Hal',
    free: 'halmentes',
    source: 'halat',
    hint: 'Hal, halliszt, szardella, lazac, tonhal.',
    emoji: '🐟',
    group: 'allergen',
  },
  crustacean: {
    name: 'Rákfélék',
    free: 'rákmentes',
    source: 'rákfélét',
    hint: 'Garnéla, rák, homár, languszta.',
    emoji: '🦐',
    group: 'allergen',
  },
  mollusc: {
    name: 'Puhatestűek',
    free: 'puhatestű-mentes',
    source: 'puhatestűt',
    hint: 'Kagyló, osztriga, tintahal, polip, csiga.',
    emoji: '🐚',
    group: 'allergen',
  },
  celery: {
    name: 'Zeller',
    free: 'zellermentes',
    source: 'zellert',
    hint: 'Zeller, zellergumó, zellerlevél – gyakori a leveskockákban.',
    emoji: '🥬',
    group: 'allergen',
  },
  mustard: {
    name: 'Mustár',
    free: 'mustármentes',
    source: 'mustárt',
    hint: 'Mustár és mustármag, gyakran a fűszerkeverékekben.',
    emoji: '🌭',
    group: 'allergen',
  },
  sulphite: {
    name: 'Szulfit',
    free: 'szulfitmentes',
    source: 'szulfitot',
    hint: 'Kén-dioxid és szulfitok (E220–E228) – bor, aszalt gyümölcs.',
    emoji: '🍷',
    group: 'allergen',
  },
  lupin: {
    name: 'Csillagfürt',
    free: 'csillagfürtmentes',
    source: 'csillagfürtöt',
    hint: 'Lupin/csillagfürt-liszt, néhány gluténmentes pékáruban.',
    emoji: '🌸',
    group: 'allergen',
  },
  vegan: {
    name: 'Vegán',
    free: 'vegán',
    source: 'állati eredetű összetevőt',
    hint: 'Az OpenFoodFacts saját besorolása alapján, nem szótárból.',
    emoji: '🌱',
    group: 'preference',
  },
  vegetarian: {
    name: 'Vegetáriánus',
    free: 'vegetáriánus',
    source: 'húsból származó összetevőt',
    hint: 'Az OpenFoodFacts saját besorolása alapján, nem szótárból.',
    emoji: '🥗',
    group: 'preference',
  },
  phenylalanine: {
    name: 'Fenilalanin',
    free: 'fenilalaninmentes',
    source: 'aszpartámot',
    hint:
      'Fenilketonúriához: aszpartám (E951) és aszpartám-aceszulfám só (E962). ' +
      'Csak az édesítőszert figyeli – a termék fehérjéjében lévő fenilalanint nem.',
    emoji: '🧪',
    group: 'additive',
  },
  colours: {
    name: 'Jelölt színezékek',
    free: 'színezékmentes',
    source: 'ilyen színezéket',
    hint:
      'A hat színezék (E102, E104, E110, E122, E124, E129), amelyre az EU kötelező ' +
      'figyelmeztetést ír elő: „hátrányosan befolyásolhatja a gyermekek tevékenységét és figyelmét”.',
    emoji: '🎨',
    group: 'additive',
  },
  sweetener: {
    name: 'Édesítőszerek',
    free: 'édesítőszer-mentes',
    source: 'édesítőszert',
    hint: 'Aszpartám, szukralóz, aceszulfám-K, szacharin, szteviol és a cukoralkoholok (szorbit, xilit, eritrit, maltit…).',
    emoji: '🍬',
    group: 'additive',
  },
  glutamate: {
    name: 'Glutamát',
    free: 'glutamátmentes',
    source: 'glutamátot',
    hint: 'Az ízfokozó glutamátok (E620–E625), pl. nátrium-glutamát. Az élesztőkivonat természetes glutamátját nem jelöli.',
    emoji: '🧂',
    group: 'additive',
  },
};

/** A saját kerülendő szavak sora a termékoldalon. */
export const CUSTOM_LABEL = { name: 'Saját lista', emoji: '📝' };

/** Név és ikon egy ítélet-sorhoz – beépített szűrőhöz vagy a saját listához. */
export function findingLabel(key: FindingKey): { name: string; emoji: string } {
  return key === 'custom' ? CUSTOM_LABEL : DIET_LABEL[key];
}
