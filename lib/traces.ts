/**
 * A „nyomokban tartalmazhat” rész leválasztása az összetevő-szövegről.
 *
 * Erre azért van szükség, mert a nyomnyi mennyiség más ítélet („Óvatosan”),
 * mint az összetevő („Nem mentes”). A gépi fordításnál ezt a fordító választja
 * le, a magyar (és a fordítás nélkül olvasott) szövegben viszont egyben áll:
 * „Összetevők: … . Nyomokban tejet tartalmazhat.” – a leválasztás nélkül a
 * tej tiltás lenne.
 *
 * Óvatossági elv: kétes esetben NEM választunk le. Ha egy valódi összetevő
 * tévesen a nyomokban-részbe kerülne, a „Nem mentes” helyett csak „Óvatosan”
 * lenne – ezért a mondat végi „…tartalmazhat” alakot csak akkor fogadjuk el,
 * ha a mondat biztosan nem maga az összetevőlista.
 */
import { normalize } from './text';

export type TraceSplit = {
  /** Az összetevők, a nyomokban-rész helyén szóközökkel. */
  main: string;
  /** Csak a nyomokban-rész, minden más helyén szóközökkel. */
  traces: string;
  /** Volt-e nyomokban-rész. */
  found: boolean;
};

/**
 * Kifejezések, amelyek a nyomokban-rész ELEJÉT jelölik: tőlük a mondat végéig
 * tart. Ékezet nélküli, kisbetűs alakban (a `normalize` kimenetén futnak).
 *
 * A magyar és az angol mellett azoknak a nyelveknek a fordulatai, amelyeket a
 * szótár fordítás nélkül olvas (lásd `COVERED_LANGUAGES` a `diet.ts`-ben).
 */
const STARTERS: RegExp[] = [
  // magyar
  /\bnyomokban\b/, /\bnyomokat\b/, /\bnyomnyi\b/, /\belofordulhat\b/,
  // angol
  /\bmay (?:also )?contain\b/, /\bcan contain\b/, /\btraces? of\b/,
  // német
  /\bkann\b/, /\bspuren\b/,
  // francia
  /\bpeut contenir\b/, /\btraces?\b/,
  // olasz
  /\bpuo contenere\b/, /\btracce\b/,
  // spanyol
  /\bpuede contener\b/, /\btrazas\b/,
  // lengyel
  /\bmoze zawierac\b/, /\bsladowe\b/, /\bsladow\b/,
  // román
  /\bpoate contine\b/, /\burme\b/,
  // cseh, szlovák
  /\bmuze obsahovat\b/, /\bmoze obsahovat\b/, /\bstopy\b/,
  // horvát, szerb, bosnyák, szlovén
  /\bmoze sadrzavati\b/, /\bmoze sadrzati\b/, /\btragove\b/, /\blahko vsebuje\b/, /\bsledi\b/,
];

/**
 * Az üzemre vonatkozó mondat („Az üzemben földimogyorót is feldolgoznak.”)
 * teljes egészében nyomokban-rész: a kulcsszó ott a mondat közepén áll.
 */
const FACTORY: RegExp[] = [
  /\buzem\w*/, /\bgyartosor\w*/,
  /\bfactory\b/, /\bfacility\b/, /\bproduction line\b/,
  // „Wyprodukowano w zakładzie, który przetwarza…", „Hergestellt in einem
  // Betrieb, der auch … verarbeitet", „vyrobeno v provozu / v prevádzke".
  /\bw zakladzie\b/, /\bbetrieb\b/, /\bv provozu\b/, /\bv prevadzke\b/,
];

/** A mondat végén álló „…tartalmazhat” – a felsorolás ilyenkor előtte van. */
const TRAILING = /\btartalmazhat\w*/;

/** A mondat maga az összetevőlista – ilyet sosem választunk le egészben. */
const INGREDIENT_LIST = /\bosszetev\w*|\bingredients?\b|\bzutaten\b/;

/** A mondat végi alakot egymagában álló szövegnél csak ennyi karakterig hisszük el. */
const SHORT_ALONE = 160;

type Range = { start: number; end: number };

/**
 * Mondatokra bontás. Határ a pont, felkiáltó- és kérdőjel, ha szóköz vagy a
 * szöveg vége követi (a „2.5%” pontja így nem határ), valamint a sortörés.
 */
function sentences(text: string): Range[] {
  const out: Range[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    const boundary =
      ch === '\n' || ((ch === '.' || ch === '!' || ch === '?') && (next === undefined || /\s/.test(next)));
    if (boundary) {
      out.push({ start, end: i + 1 });
      start = i + 1;
    }
  }
  if (start < text.length) out.push({ start, end: text.length });
  return out.filter((range) => text.slice(range.start, range.end).trim().length > 0);
}

/** A nyomokban-rész egy mondaton belül, vagy `null`. */
function traceRange(norm: string, sentence: Range, sentenceCount: number): Range | null {
  const body = norm.slice(sentence.start, sentence.end);

  if (FACTORY.some((re) => re.test(body)) && !INGREDIENT_LIST.test(body)) return sentence;

  let first = -1;
  for (const re of STARTERS) {
    const match = re.exec(body);
    if (match && (first === -1 || match.index < first)) first = match.index;
  }
  if (first !== -1) return { start: sentence.start + first, end: sentence.end };

  if (TRAILING.test(body) && !INGREDIENT_LIST.test(body)) {
    // Egymagában álló mondatnál (nincs más mondat a szövegben) csak rövid
    // szövegnél hisszük el, hogy az egész csak a nyomokban-felsorolás.
    if (sentenceCount > 1 || body.trim().length <= SHORT_ALONE) return sentence;
  }

  return null;
}

function blankOutside(text: string, ranges: Range[]): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const inside = ranges.some((r) => i >= r.start && i < r.end);
    out += inside || text[i] === '\n' ? text[i] : ' ';
  }
  return out;
}

function blankInside(text: string, ranges: Range[]): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const inside = ranges.some((r) => i >= r.start && i < r.end);
    out += inside && text[i] !== '\n' ? ' ' : text[i];
  }
  return out;
}

/**
 * Szétválasztja a szöveget összetevőkre és nyomokban-részre. Mindkét kimenet
 * ugyanolyan hosszú, mint a bemenet, így a találatok pozíciója az eredeti
 * szövegre mutat (a kiemeléshez).
 */
export function splitTraces(text: string): TraceSplit {
  const norm = normalize(text);
  const parts = sentences(norm);
  const ranges = parts
    .map((sentence) => traceRange(norm, sentence, parts.length))
    .filter((range): range is Range => range !== null);

  if (ranges.length === 0) return { main: text, traces: '', found: false };

  return { main: blankInside(text, ranges), traces: blankOutside(text, ranges), found: true };
}
