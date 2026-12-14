/**
 * Az OpenFoodFacts adatai hol ékezetesek, hol nem, és a kis/nagybetű is vegyes.
 * Ezért mindent ékezet nélküli kisbetűs alakra hozunk az összehasonlítás előtt.
 *
 * Szándékosan kézi térkép, nem `String.prototype.normalize('NFD')`:
 * a Hermes motor Unicode-normalizálása nem megbízható minden RN-verzióban.
 *
 * **Minden csere pontosan egy karakter egy karakterre.** Ez nem szépészeti
 * kérdés: a találatokat ki akarjuk emelni az EREDETI szövegben, ehhez pedig a
 * normalizált alak karakterindexeinek egyeznie kell az eredetiével. Ezért lesz
 * az „ß"-ből is „s" és nem „ss".
 */
const ACCENTS: Record<string, string> = {
  á: 'a', â: 'a', à: 'a', ä: 'a', å: 'a', ã: 'a', ą: 'a', ă: 'a', ā: 'a', ǎ: 'a',
  é: 'e', ê: 'e', è: 'e', ë: 'e', ę: 'e', ě: 'e', ē: 'e', ė: 'e',
  í: 'i', î: 'i', ì: 'i', ï: 'i', ī: 'i', į: 'i',
  ó: 'o', ö: 'o', ő: 'o', ô: 'o', ò: 'o', õ: 'o', ø: 'o', ō: 'o',
  ú: 'u', ü: 'u', ű: 'u', û: 'u', ù: 'u', ů: 'u', ū: 'u', ų: 'u',
  ç: 'c', ñ: 'n', ý: 'y', ß: 's',
  // Francia és skandináv ligatúrák. Egy betűt egyre cserélünk, ezért az
  // „œuf"-ből „ouf" lesz – a szótár ezt az alakot is ismeri.
  œ: 'o', æ: 'a',
  // Közép- és kelet-európai betűk. Ezek nélkül a lengyel „pszenica" és a cseh
  // „mléko" fel sem ismerhető – márpedig a magyar polcon sok ilyen termék van.
  š: 's', ś: 's', ș: 's', ş: 's',
  ž: 'z', ź: 'z', ż: 'z',
  č: 'c', ć: 'c', ĉ: 'c',
  ř: 'r', ŕ: 'r',
  ť: 't', ț: 't', ţ: 't',
  ď: 'd', đ: 'd', ð: 'd',
  ň: 'n', ń: 'n',
  ľ: 'l', ĺ: 'l', ł: 'l',
  ğ: 'g', ĝ: 'g',
};

export function normalize(input: string): string {
  let out = '';
  for (const ch of input.toLowerCase()) {
    out += ACCENTS[ch] ?? ch;
  }
  return out;
}

export type Token = {
  /** Normalizált alak – ezen fut az összehasonlítás. */
  text: string;
  /** Kezdő- és záróindex az EREDETI szövegben, a kiemeléshez. */
  start: number;
  end: number;
};

/**
 * Szavakra bontás pozícióval együtt. Normalizálás után minden betű a-z, így
 * minden más (szóköz, vessző, zárójel, százalékjel, kötőjel) elválasztó.
 *
 * A kötőjel is elválasztó: a „gluten-free" így két szó lesz, amit a
 * tagadás-figyelő (`diet.ts`) a rákövetkező „free" szó alapján kiszűr.
 */
export function tokenizeWithOffsets(input: string): Token[] {
  const normalized = normalize(input);
  const tokens: Token[] = [];

  let start = -1;
  for (let i = 0; i <= normalized.length; i++) {
    const ch = i < normalized.length ? normalized[i] : '';
    const isWordChar = (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9');

    if (isWordChar && start === -1) start = i;
    else if (!isWordChar && start !== -1) {
      tokens.push({ text: normalized.slice(start, i), start, end: i });
      start = -1;
    }
  }

  return mergeECodes(tokens, normalized);
}

const E_NUMBER = /^\d{3,4}[a-z]?$/;

/**
 * Az E-számot a csomagolás háromféleképp írja: „E621", „E 621", „E-621".
 * Az utóbbi kettő két szóra esne szét („e" + „621"), és egyik szűrő sem
 * ismerné fel – ezért ezeket egy szóvá vonjuk össze: „e621".
 */
function mergeECodes(tokens: Token[], normalized: string): Token[] {
  const out: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = tokens[i + 1];
    if (
      token.text === 'e' &&
      next !== undefined &&
      E_NUMBER.test(next.text) &&
      next.start - token.end <= 2 &&
      /^[\s\-\u00a0]*$/.test(normalized.slice(token.end, next.start))
    ) {
      out.push({ text: `e${next.text}`, start: token.start, end: next.end });
      i++;
      continue;
    }
    out.push(token);
  }
  return out;
}

export function tokenize(input: string): string[] {
  return tokenizeWithOffsets(input).map((token) => token.text);
}

/** Tagadó szó a kulcsszó UTÁN: „glutén mentes", „gluten free", „glutén nélkül". */
export const NEGATION_AFTER = new Set(['mentes', 'free', 'nelkul']);
/** Tagadó szó a kulcsszó ELŐTT: „sans gluten", „ohne Gluten", „non-dairy". */
export const NEGATION_BEFORE = new Set(['sans', 'ohne', 'non']);
/** Tagadó végződés egybeírva: „gluténmentes", „lactosefree", „glutenfrei". */
export const NEGATION_SUFFIX = ['mentes', 'free', 'frei'];
