import { additiveByCode, parseECode, tagMatchesCode } from './additives';
import { findCustomHits } from './custom';
import { DIET_LABEL, KEYWORDS, KeywordSet } from './keywords';
import { ProductNote } from './notes';
import {
  NEGATION_AFTER,
  NEGATION_BEFORE,
  NEGATION_SUFFIX,
  normalize,
  tokenizeWithOffsets,
} from './text';
import { splitTraces } from './traces';
import {
  DIET_KEYS,
  DietKey,
  Evidence,
  Finding,
  FindingSource,
  DietProfile,
  Person,
  Product,
  Profile,
  Verdict,
} from './types';

/** Minél nagyobb, annál rosszabb. Az `unknown` szándékosan a `caution` fölött van:
 *  a „nem tudjuk" érzékeny étrendnél veszélyesebb, mint a jelölt nyomnyi mennyiség. */
const RANK: Record<Verdict, number> = { safe: 0, caution: 1, unknown: 2, unsafe: 3 };

export function worse(a: Verdict, b: Verdict): Verdict {
  return RANK[a] >= RANK[b] ? a : b;
}

type Hit = {
  /** Normalizált (ékezet nélküli, kisbetűs) alak – ezzel dolgozik a szótár. */
  word: string;
  /** Ahogy a szövegben áll – ezt mutatjuk a felhasználónak. */
  original: string;
  keyword: string;
  certain: boolean;
  start: number;
  end: number;
};

const E_CODE = /^e\d{3,4}$/;

type PrefixMatch = { keyword: string; kind: 'source' | 'uncertain' | 'exception' };

/**
 * A leghosszabb illeszkedő előtagot keresi. A kivételeket regisztráljuk először,
 * így azonos hossznál a kivétel nyer (biztonságos irányba nem tévedhetünk el:
 * azonos hosszú kulcsszó és kivétel csak ugyanaz a szó lehetne).
 */
function longestPrefix(word: string, set: KeywordSet): PrefixMatch | null {
  let best: PrefixMatch | null = null;
  const consider = (list: string[], kind: PrefixMatch['kind']) => {
    for (const raw of list) {
      const keyword = normalize(raw);
      if (!word.startsWith(keyword)) continue;
      // Az E-szám nem előtag: az „e110" nem találat az „e1105"-re (lizozim).
      // Betű jöhet utána („e160a"), számjegy nem.
      if (E_CODE.test(keyword) && /\d/.test(word.charAt(keyword.length))) continue;
      if (best === null || keyword.length > best.keyword.length) {
        best = { keyword, kind };
      }
    }
  };
  consider(set.exceptions, 'exception');
  consider(set.uncertain, 'uncertain');
  consider(set.sources, 'source');
  return best;
}


/**
 * Végigmegy az összetevő-szavakon és összegyűjti a találatokat, az EREDETI
 * szövegbeli pozíciójukkal együtt – hogy a felületen kiemelhessük őket.
 *
 * A tagadás-felismerés nem szépítés, hanem biztonsági kérdés: nélküle a
 * „gluténmentes" és a „sans gluten" a saját kulcsszavára akadna fel, és épp
 * az ellenkezőjét állítanánk annak, ami a csomagoláson van.
 */
export function findHits(ingredientsText: string, set: KeywordSet): Hit[] {
  const tokens = tokenizeWithOffsets(ingredientsText);
  const hits: Hit[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i].text;
    if (NEGATION_SUFFIX.some((suffix) => word.endsWith(suffix))) continue;

    const previous = tokens[i - 1]?.text;
    if (previous !== undefined && NEGATION_BEFORE.has(previous)) continue;

    const next = tokens[i + 1]?.text;
    if (next !== undefined && NEGATION_AFTER.has(next)) continue;

    // A kifejezés-kivételt MINDKÉT irányban nézni kell: a „cocoa butter"-nél a
    // kulcsszó áll hátul, a „noix de coco"-nál viszont elöl. Csak visszafelé
    // figyelve az utóbbi dióként akadna fenn.
    const forward = tokens
      .slice(i, i + 3)
      .map((token) => token.text)
      .join(' ');
    const backward = previous !== undefined ? `${previous} ${word}` : null;

    const excluded = set.phraseExceptions.some((exception) => {
      const phrase = normalize(exception);
      return forward.startsWith(phrase) || (backward !== null && backward.startsWith(phrase));
    });
    if (excluded) continue;

    // Kétszavas forrás („kén-dioxid"): a találat a két szót együtt fedi le.
    const phraseSource =
      backward === null
        ? undefined
        : set.phraseSources.find((raw) => backward.startsWith(normalize(raw)));
    if (backward !== null && phraseSource !== undefined) {
      hits.push({
        word: backward,
        keyword: normalize(phraseSource),
        certain: true,
        original: ingredientsText.slice(tokens[i - 1].start, tokens[i].end),
        start: tokens[i - 1].start,
        end: tokens[i].end,
      });
      continue;
    }

    const match = longestPrefix(word, set);
    if (match?.kind === 'exception') continue;

    if (match !== null) {
      hits.push({
        word,
        keyword: match.keyword,
        certain: match.kind === 'source',
        original: ingredientsText.slice(tokens[i].start, tokens[i].end),
        start: tokens[i].start,
        end: tokens[i].end,
      });
      continue;
    }

    // Az előtag nem talált: megnézzük azt a szűk listát, ahol a kulcsszó a szó
    // belsejében is számít („tyúktojás", „Magermilchpulver"). A kivételeket már
    // fentebb kiszűrtük, így a „kókuszdió" és a „Buchweizen" nem jut idáig.
    const infix = set.infixes.find((raw) => word.includes(normalize(raw)));
    if (infix !== undefined) {
      hits.push({
        word,
        keyword: normalize(infix),
        certain: true,
        original: ingredientsText.slice(tokens[i].start, tokens[i].end),
        start: tokens[i].start,
        end: tokens[i].end,
      });
    }
  }

  return hits;
}

/**
 * Amely nyelveken a szótár tényleg ért. A listát mérés alapján bővítettük:
 * a magyar polcon lévő termékek jelentős részénél az OpenFoodFactsben nem
 * magyarul van az összetevő-szöveg.
 */
const COVERED_LANGUAGES = new Set([
  'hu', 'en', 'de', 'fr',
  'pl', 'ro', 'it', 'cs', 'sk', 'hr', 'sr', 'sl', 'bs', 'es',
]);

/** Cirill, görög, héber, arab írás – a tokenizálónk a-z-t vár, ezekből semmit nem lát. */
const NON_LATIN = /[Ͱ-ϿЀ-ӿ֐-׿؀-ۿ]/;

/** Meg tudjuk-e egyáltalán érteni ezt az összetevő-szöveget. */
export function canReadIngredients(product: Product): boolean {
  const text = product.ingredientsText ?? '';
  if (text.trim().length === 0) return false;
  if (NON_LATIN.test(text)) return false;

  // Jelöletlen nyelvnél megpróbáljuk: a szótár elég széles ahhoz, hogy a
  // jelöletlen szövegek zöme (angol, magyar) így is átmenjen.
  if (product.ingredientsLang === null) return true;

  return COVERED_LANGUAGES.has(product.ingredientsLang);
}

function spansOf(hits: Hit[]): Evidence[] {
  return hits.map((hit) => ({ text: hit.word, start: hit.start, end: hit.end }));
}

/** Ismétlődő szavakat egyszer soroljuk fel az indoklásban. */
/**
 * A talált szavak úgy, ahogy a szövegben állnak („búzaliszt”, nem „buzaliszt”),
 * kis- és nagybetűre nem duplikálva.
 */
function uniqueWords(hits: Hit[]): string[] {
  const seen = new Map<string, string>();
  for (const hit of hits) {
    if (!seen.has(hit.word)) seen.set(hit.word, hit.original.toLocaleLowerCase('hu'));
  }
  return Array.from(seen.values());
}

/**
 * A vegán/vegetáriánus besorolást az OpenFoodFacts már kiszámolja az
 * összetevőkből. Ezt szótárból újraszámolni sem megbízható, sem érdemes nem
 * lenne, ezért ezeknél kizárólag az adatbázis besorolására támaszkodunk.
 */
function evaluateFromAnalysis(product: Product, diet: DietKey): Finding {
  const analysis = KEYWORDS[diet].analysis;
  const label = DIET_LABEL[diet];
  const tags = product.analysisTags;
  const base = { diet, evidence: [] as string[], spans: [] as Evidence[], source: 'data' as const };

  if (!analysis) throw new Error(`A(z) ${diet} étrendhez nincs besorolási szabály.`);

  const hit = (list: string[]) => tags.find((tag) => list.includes(tag));

  // A besorolási kódot (pl. „en:non-vegan”) nem mutatjuk: az indoklás elmondja.
  const bad = hit(analysis.bad);
  if (bad) return { ...base, verdict: 'unsafe', reason: `Az adatbázis szerint nem ${label.free}.` };

  const maybe = hit(analysis.maybe);
  if (maybe) {
    return {
      ...base,
      verdict: 'caution',
      reason: 'Van olyan összetevő, aminek az eredetét az adatbázis nem tudta eldönteni.',
    };
  }

  const good = hit(analysis.good);
  if (good) return { ...base, verdict: 'safe', reason: `Az adatbázis szerint ${label.free}.` };

  return {
    ...base,
    verdict: 'unknown',
    reason: 'Ehhez a termékhez nincs besorolás az adatbázisban.',
  };
}

/** `e951` → „E951 (aszpartám)”; ismeretlen névnél csak az E-szám. */
function describeAdditive(code: string): string {
  const upper = code.toUpperCase();
  const known = additiveByCode(code);
  return known ? `${upper} (${known.name})` : upper;
}

/** Egyetlen étrend kiértékelése egy termékre. */
export function evaluateDiet(product: Product, diet: DietKey): Finding {
  const set = KEYWORDS[diet];
  const label = DIET_LABEL[diet];

  // Az összetevő-szöveg gépi fordításból származik-e. Csak azoknál az ágaknál
  // számít, amelyek tényleg a szövegből dolgoznak: az OFF-címkék akkor is
  // adatok maradnak, ha a szöveget közben lefordítottuk.
  // A `?? null` nem díszítés: a korábbi verzióval mentett termékeknél ez a
  // mező hiányzik, és a puszta `!== null` minden régi rekordot fordítottnak
  // hinne.
  const translated = (product.translation ?? null) !== null;
  const textSource: FindingSource = translated ? 'translation' : 'data';
  const base = { diet, spans: [] as Evidence[] };

  // 1. Gyártói címke a legerősebb jel – felülír mindent, amit az összetevő-
  //    szövegből kiolvasnánk (pl. „laktózmentes tej").
  const freeLabel = product.labelTags.find((tag) => set.freeLabels.includes(tag));
  if (freeLabel) {
    return {
      ...base,
      source: 'data',
      verdict: 'safe',
      reason: `A gyártó ${label.free} termékként jelöli.`,
      // A nyers címkekód (pl. „en:no-gluten”) a felhasználónak semmit nem mond.
      evidence: [`„${label.free}” címke a csomagoláson`],
    };
  }

  // 2. A vegán/vegetáriánus besorolás külön úton megy.
  if (set.analysis) return evaluateFromAnalysis(product, diet);

  const allergens = product.allergenTags.filter((tag) => set.allergenTags.includes(tag));
  const additives = set.additiveCodes.filter((code) =>
    (product.additiveTags ?? []).some((tag) => tagMatchesCode(tag, code)),
  );
  // A „nyomokban tartalmazhat” rész a szövegen belül is állhat (magyar vagy
  // fordítás nélkül olvasott szöveg): azt nyomnyi mennyiségként kezeljük.
  const split = splitTraces(product.ingredientsText ?? '');
  const hits = findHits(split.main, set);
  const certain = hits.filter((hit) => hit.certain);

  // 3. Deklarált allergén, az adatbázis által felismert adalékanyag, vagy
  //    egyértelmű összetevő.
  if (allergens.length > 0 || additives.length > 0 || certain.length > 0) {
    const fromText = certain.length > 0;
    return {
      ...base,
      source: fromText ? textSource : 'data',
      verdict: 'unsafe',
      reason: fromText
        ? translated
          ? 'A lefordított összetevők között szerepel.'
          : 'Az összetevők között szerepel.'
        : allergens.length > 0
          ? 'A gyártó allergénként tünteti fel.'
          : 'Az adatbázis szerint adalékanyagként tartalmazza.',
      // A nyers allergénkód (pl. „en:milk”) a felhasználónak semmit nem mond; az
      // indoklás szövege már elmondja, honnan tudjuk. Az E-számot viszont a
      // csomagoláson is így keresi, ezért azt a nevével együtt mutatjuk.
      evidence: fromText
        ? uniqueWords(certain)
        : allergens.length > 0
          ? []
          : additives.map(describeAdditive),
      spans: spansOf(certain),
    };
  }

  // 4. Nyomokban tartalmazhatja, vagy bizonytalan összetevő (zab, maláta).
  //
  //    A fordított szövegnél a „nyomokban tartalmazhat" rész külön mezőben jön:
  //    ha egybe hagynánk az összetevőkkel, a 3. ág tiltásnak venné, holott csak
  //    nyomnyi mennyiségről van szó.
  const traces = product.traceTags.filter((tag) => set.allergenTags.includes(tag));
  const uncertain = hits.filter((hit) => !hit.certain);
  // A szövegen belüli nyomokban-részben minden találat nyomnyi – a zab is.
  const textTraceHits = findHits(split.traces, set);
  const traceHits = [...textTraceHits, ...findHits(product.translation?.traces ?? '', set)];

  if (traces.length > 0 || uncertain.length > 0 || traceHits.length > 0) {
    const fromText = uncertain.length > 0 || traceHits.length > 0;
    const words = uniqueWords([...uncertain, ...traceHits]);
    return {
      ...base,
      source: fromText ? textSource : 'data',
      verdict: 'caution',
      reason:
        traces.length > 0 || traceHits.length > 0
          ? 'Nyomokban tartalmazhatja.'
          : 'Bizonytalan összetevő – érdemes a csomagolást is elolvasni.',
      evidence: fromText ? words : [],
      // Csak a szövegben lévő találatokat emeljük ki – a fordításból jövő
      // nyomokban-rész külön mezőben van, oda a pozíciók nem mutatnak.
      spans: spansOf([...uncertain, ...textTraceHits]),
    };
  }

  // 5. Nincs miből dolgozni. Ez NEM azonos a „mentes"-sel.
  const hasIngredients = (product.ingredientsText ?? '').trim().length > 0;
  if (!hasIngredients && product.allergenTags.length === 0) {
    return {
      ...base,
      source: 'data',
      verdict: 'unknown',
      reason: 'Ehhez a termékhez nincs összetevő-adat az adatbázisban.',
      evidence: [],
    };
  }

  // 6. Van szöveg, de nem értjük a nyelvét – és nincs allergén-címke sem, ami
  //    kisegítene. A hallgatásunk ilyenkor nem bizonyíték, csak értetlenség,
  //    ezért nem mondhatjuk rá, hogy mentes.
  if (!canReadIngredients(product) && product.allergenTags.length === 0) {
    return {
      ...base,
      source: 'data',
      verdict: 'unknown',
      reason: 'Az összetevők olyan nyelven vannak, amit nem tudunk megbízhatóan ellenőrizni.',
      evidence: [],
    };
  }

  // 7. Van adat, értjük is, és nem találtunk semmit.
  return {
    ...base,
    source: textSource,
    verdict: 'safe',
    reason: translated
      ? `A lefordított összetevők között nem találtunk ${label.source}.`
      : `Az összetevők között nem találtunk ${label.source}.`,
    evidence: [],
  };
}

/**
 * A saját kerülendő szavak kiértékelése. Ugyanazt az ítéletskálát használja,
 * mint a beépített szűrők, de csak az összetevő-szövegből dolgozik: a
 * gyártói címkék és az OFF allergénkódjai a saját szavakról nem mondanak
 * semmit.
 */
export function evaluateCustom(product: Product, entries: string[]): Finding {
  const translated = (product.translation ?? null) !== null;
  const textSource: FindingSource = translated ? 'translation' : 'data';
  const base = { diet: 'custom' as const };

  const unique = (hits: { original: string }[]) =>
    Array.from(new Set(hits.map((hit) => hit.original.toLocaleLowerCase('hu'))));

  const split = splitTraces(product.ingredientsText ?? '');
  const hits = findCustomHits(split.main, entries);

  // Az E-számos bejegyzéseket az adatbázis adalékanyag-listájában is keressük:
  // az OFF a nevekből is felismeri őket, olyanokból is, amiket mi nem ismerünk.
  const tagged = entries
    .map(parseECode)
    .filter((code): code is string => code !== null)
    .filter((code) => (product.additiveTags ?? []).some((tag) => tagMatchesCode(tag, code)));

  if (hits.length === 0 && tagged.length > 0) {
    return {
      ...base,
      source: 'data',
      verdict: 'unsafe',
      reason: 'Az adatbázis szerint adalékanyagként tartalmaz valamit a saját listádról.',
      evidence: tagged.map(describeAdditive),
      spans: [],
    };
  }

  if (hits.length > 0) {
    return {
      ...base,
      source: textSource,
      verdict: 'unsafe',
      reason: translated
        ? 'A lefordított összetevők között szerepel a saját listádról.'
        : 'Az összetevők között szerepel a saját listádról.',
      evidence: unique(hits),
      spans: hits.map((hit) => ({ text: hit.original, start: hit.start, end: hit.end })),
    };
  }

  const textTraceHits = findCustomHits(split.traces, entries);
  const traceHits = [
    ...textTraceHits,
    ...findCustomHits(product.translation?.traces ?? '', entries),
  ];
  if (traceHits.length > 0) {
    return {
      ...base,
      source: textSource,
      verdict: 'caution',
      reason: 'Nyomokban tartalmazhatja.',
      evidence: unique(traceHits),
      spans: textTraceHits.map((hit) => ({ text: hit.original, start: hit.start, end: hit.end })),
    };
  }

  if ((product.ingredientsText ?? '').trim().length === 0) {
    return {
      ...base,
      source: 'data',
      verdict: 'unknown',
      reason: 'Ehhez a termékhez nincs összetevő-adat az adatbázisban.',
      evidence: [],
      spans: [],
    };
  }

  if (!canReadIngredients(product)) {
    return {
      ...base,
      source: 'data',
      verdict: 'unknown',
      reason: 'Az összetevők olyan nyelven vannak, amit nem tudunk megbízhatóan ellenőrizni.',
      evidence: [],
      spans: [],
    };
  }

  return {
    ...base,
    source: textSource,
    verdict: 'safe',
    reason: translated
      ? 'A lefordított összetevők között nem találtunk semmit a saját listádról.'
      : 'Az összetevők között nem találtunk semmit a saját listádról.',
    evidence: [],
    spans: [],
  };
}

export function activeDiets(profile: DietProfile): DietKey[] {
  return DIET_KEYS.filter((diet) => profile.diets[diet]);
}

/**
 * Szigorú mód: a „nyomokban tartalmazhatja" is tiltás.
 *
 * Cöliákiásnál és súlyos allergiánál a nyomnyi mennyiség is kizáró, nekik a
 * sárga jelzés félrevezető. Az `unknown` szándékosan **nem** válik tiltássá:
 * az adathiány továbbra is adathiány, nem tény.
 */
export function applyStrict(findings: Finding[], strict: boolean): Finding[] {
  if (!strict) return findings;

  return findings.map((finding) => {
    if (finding.verdict !== 'caution') return finding;
    return {
      ...finding,
      verdict: 'unsafe',
      reason: `${finding.reason} A szigorú mód ezt is tiltásnak veszi.`,
    };
  });
}

/** A profilban bekapcsolt étrendek kiértékelése, sorrendben. */
export function evaluate(product: Product, profile: DietProfile): Finding[] {
  const findings = activeDiets(profile).map((diet) => evaluateDiet(product, diet));
  if (profile.custom.length > 0) findings.push(evaluateCustom(product, profile.custom));
  return applyStrict(findings, profile.strict);
}

/**
 * A saját jegyzet felülír mindent, amit az adatbázisból kiolvastunk.
 *
 * Ez szándékos: ha a felhasználó a bolti polc előtt elolvasta a csomagolást,
 * az frissebb és megbízhatóbb forrás, mint egy közösségi adatbázis rekordja.
 * Amelyik étrendről nem nyilatkozott (`unset`), ott marad az eredeti ítélet.
 */
export function applyNote(findings: Finding[], note: ProductNote | null): Finding[] {
  if (!note) return findings;

  return findings.map((finding) => {
    // A saját szavakra nincs jegyzet-ítélet: a jegyzet étrendenként szól.
    if (finding.diet === 'custom') return finding;
    const own = note.diets[finding.diet];
    if (own === undefined || own === 'unset') return finding;
    return {
      diet: finding.diet,
      verdict: own,
      reason:
        own === 'safe'
          ? 'A saját jegyzeted szerint mentes.'
          : 'A saját jegyzeted szerint tartalmazza.',
      evidence: [],
      spans: [],
      source: 'note',
    };
  });
}

/**
 * A kiértékeléshez ténylegesen használt termék: az adatbázis rekordja
 * kiegészítve azzal, amit a felhasználó a csomagolásról beírt.
 *
 * A két szöveget **összefűzzük, nem választunk köztük**: így egyik forrásban
 * talált allergén sem veszhet el. A nyelvet magyarra állítjuk, mert a magyar
 * polcon a csomagoláson törvény szerint magyarul van az összetevőlista – épp
 * ezért ér többet ez a szöveg, mint az adatbázis vegyes nyelvű rekordja.
 */
/**
 * A gépi fordítást tesszük a szöveg helyére, hogy a szótár dolgozni tudjon
 * rajta – a nyelvet magyarra állítjuk, mert innentől tényleg az.
 *
 * Az eredeti szöveget NEM dobjuk el: az a hívó `product` objektumában marad,
 * így a felület mindkettőt meg tudja mutatni.
 */
export function applyTranslation(product: Product): Product {
  const translation = product.translation ?? null;
  if (translation === null) return product;
  return {
    ...product,
    ingredientsText: translation.text,
    ingredientsLang: 'hu',
  };
}

export function effectiveProduct(
  product: Product | null,
  note: ProductNote | null,
): Product | null {
  const own = (note?.ingredients ?? '').trim();
  if (product === null && own.length === 0) return null;

  const base: Product = product
    ? applyTranslation(product)
    : {
        code: note?.code ?? '',
        name: null,
        brand: null,
        imageUrl: null,
        quantity: null,
        allergenTags: [],
        traceTags: [],
        labelTags: [],
        analysisTags: [],
        additiveTags: [],
        ingredientsText: null,
        ingredientsLang: null,
        translation: null,
      };

  if (own.length === 0) return base;

  const fromDatabase = (base.ingredientsText ?? '').trim();
  return {
    ...base,
    ingredientsText: fromDatabase.length > 0 ? `${fromDatabase}\n\n${own}` : own,
    ingredientsLang: 'hu',
  };
}

/**
 * A termékoldal teljes kiértékelése. A `product` akkor `null`, ha a vonalkód
 * nincs az adatbázisban – ilyenkor a beírt összetevők vagy a saját jegyzet
 * önmagában is meg tud szólalni.
 */
export function evaluateWithNote(
  product: Product | null,
  note: ProductNote | null,
  profile: DietProfile,
): Finding[] {
  const effective = effectiveProduct(product, note);

  // Az `evaluate` már alkalmazta a szigorú módot; a jegyzet ezután írja felül,
  // mert a felhasználó saját megállapítása mindennél erősebb.
  const base: Finding[] = effective
    ? evaluate(effective, profile)
    : [...activeDiets(profile), ...(profile.custom.length > 0 ? ['custom' as const] : [])].map(
        (diet) => ({
          diet,
          verdict: 'unknown' as const,
          reason: 'Ez a termék nincs az adatbázisban.',
          evidence: [],
          spans: [],
          source: 'data' as const,
        }),
      );

  return applyNote(base, note);
}

/** Van-e olyan sor, ami a felhasználó saját jegyzetéből származik, nem adatból. */
export function hasOwnFinding(findings: Finding[]): boolean {
  return findings.some((finding) => finding.source === 'note');
}

/**
 * Van-e olyan sor, ami gépi fordításon alapul. A felületnek jeleznie kell:
 * egy fordítási hiba ugyanúgy téves ítéletet okozhat, mint egy hiányos rekord.
 */
export function hasTranslatedFinding(findings: Finding[]): boolean {
  return findings.some((finding) => finding.source === 'translation');
}

/** A kártya tetején megjelenő összesített ítélet: a legrosszabb egyedi eredmény. */
export function overallVerdict(findings: Finding[]): Verdict {
  if (findings.length === 0) return 'unknown';
  return findings.reduce<Verdict>((acc, finding) => worse(acc, finding.verdict), 'safe');
}

/** Étrendenkénti ítélet – ezt tesszük el az előzményekbe, hogy szűrni lehessen. */
export function verdictMap(findings: Finding[]): Partial<Record<DietKey, Verdict>> {
  const map: Partial<Record<DietKey, Verdict>> = {};
  for (const finding of findings) {
    // Az előzményszűrő étrendenként dolgozik; a saját lista nem étrend.
    if (finding.diet !== 'custom') map[finding.diet] = finding.verdict;
  }
  return map;
}

/** Egy személy ítélete egy termékre. */
export type PersonResult = {
  person: Person;
  findings: Finding[];
  overall: Verdict;
};

/**
 * Minden figyelt személy kiértékelése. A felület egyetlen személynél
 * pontosan úgy jelenik meg, mint a profilok előtt; többnél személyenként.
 */
export function evaluatePeople(
  product: Product | null,
  note: ProductNote | null,
  profile: Profile,
): PersonResult[] {
  return profile.people
    .filter((person) => person.active)
    .map((person) => {
      const findings = evaluateWithNote(product, note, person);
      return { person, findings, overall: overallVerdict(findings) };
    });
}

/**
 * Az összesített ítélet: a legrosszabb személyé. Akinek egy szűrője sincs
 * bekapcsolva, arról nincs mit mondani – az ő „nem tudom"-ja nem ronthatja el
 * a többiek ítéletét.
 */
export function overallOfPeople(results: PersonResult[]): Verdict {
  const judged = results.filter((result) => result.findings.length > 0);
  if (judged.length === 0) return 'unknown';
  return judged.reduce<Verdict>((acc, result) => worse(acc, result.overall), 'safe');
}

/**
 * Étrendenkénti ítélet az előzményekhez, minden személyre együtt. Ugyanaz az
 * étrend két személynél csak a szigorú mód miatt térhet el – ilyenkor a
 * rosszabbat tesszük el, mert az előzményszűrő a „biztosan mentes" termékeket
 * keresi.
 */
export function verdictMapOfPeople(results: PersonResult[]): Partial<Record<DietKey, Verdict>> {
  const map: Partial<Record<DietKey, Verdict>> = {};
  for (const result of results) {
    for (const [diet, verdict] of Object.entries(verdictMap(result.findings)) as [
      DietKey,
      Verdict,
    ][]) {
      map[diet] = map[diet] === undefined ? verdict : worse(map[diet] as Verdict, verdict);
    }
  }
  return map;
}
