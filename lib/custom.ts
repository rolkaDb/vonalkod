import {
  NEGATION_AFTER,
  NEGATION_BEFORE,
  NEGATION_SUFFIX,
  tokenizeWithOffsets,
} from './text';

/**
 * Saját kerülendő szavak: amit a beépített 17 szűrő nem fed le (pálmaolaj,
 * aszpartám, méz, egy ritka allergén). A felhasználó szabad szöveget ír be,
 * ezért itt minden óvatosabb, mint a gondosan összeállított szótárnál:
 * a túl rövid szavak csak szűken egyeznek, és a lista mérete korlátos.
 */

export const CUSTOM_MAX_WORDS = 30;
export const CUSTOM_MAX_LENGTH = 40;

/**
 * Ennyi betűtől a szó a szó **belsejében** is egyezik („olaj" → „pálmaolaj").
 * Rövidebbnél csak a szó eleje, kevés toldalékkal: a „só" a „sós"-t és a
 * „sóval"-t megtalálja, de a „sovány tejport" nem.
 */
const INFIX_MIN = 4;
const SHORT_SUFFIX_MAX = 3;

function entryTokens(entry: string): string[] {
  return tokenizeWithOffsets(entry).map((token) => token.text);
}

/** Két bejegyzés ugyanaz-e, kis- és nagybetűtől, ékezettől függetlenül. */
function entryKey(entry: string): string {
  return entryTokens(entry).join(' ');
}

export type CustomWordCheck = { ok: true; word: string } | { ok: false; message: string };

/** Felvehető-e a szó a listára; ha igen, a megtisztított alakját adja vissza. */
export function checkCustomWord(raw: string, list: string[]): CustomWordCheck {
  const word = raw.replace(/\s+/g, ' ').trim();
  if (word.length === 0) return { ok: false, message: 'Írj be egy szót.' };
  if (word.length > CUSTOM_MAX_LENGTH) {
    return { ok: false, message: `Legfeljebb ${CUSTOM_MAX_LENGTH} karakter lehet.` };
  }

  const key = entryKey(word);
  if (key.replace(/ /g, '').length < 2) {
    return { ok: false, message: 'Legalább két betű kell.' };
  }
  if (list.some((existing) => entryKey(existing) === key)) {
    return { ok: false, message: 'Ez már szerepel a listán.' };
  }
  if (list.length >= CUSTOM_MAX_WORDS) {
    return { ok: false, message: `Legfeljebb ${CUSTOM_MAX_WORDS} szó lehet a listán.` };
  }
  return { ok: true, word };
}

/** Mentett vagy visszatöltött listából csak az érvényes, ismétlés nélküli elemek maradnak. */
export function cleanCustomList(raw: unknown[]): string[] {
  const list: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const check = checkCustomWord(item, list);
    if (check.ok) list.push(check.word);
  }
  return list;
}

export type CustomHit = {
  /** A listaelem, amelyik egyezett. */
  entry: string;
  /** Ahogy a szövegben áll – ezt mutatjuk. */
  original: string;
  start: number;
  end: number;
};

function tokenMatches(token: string, part: string, single: boolean): boolean {
  if (single && part.length >= INFIX_MIN) return token.includes(part);
  if (part.length >= INFIX_MIN) return token.startsWith(part);
  return token.startsWith(part) && token.length - part.length <= SHORT_SUFFIX_MAX;
}

/**
 * Megkeresi a listaelemeket az összetevő-szövegben. A többszavas elem
 * („nátrium glutamát") egymás utáni szavakra illeszkedik, így a kötőjeles
 * „nátrium-glutamát" is egyezik vele.
 *
 * A tagadást ugyanúgy figyeljük, mint a beépített szűrőknél: a
 * „pálmaolajmentes" és a „pálmaolaj nélkül" nem találat.
 */
export function findCustomHits(text: string, entries: string[]): CustomHit[] {
  const tokens = tokenizeWithOffsets(text);
  const hits: CustomHit[] = [];
  const used = new Set<number>();

  for (const entry of entries) {
    const parts = entryTokens(entry);
    if (parts.length === 0) continue;
    const single = parts.length === 1;

    for (let i = 0; i + parts.length <= tokens.length; i++) {
      if (used.has(i)) continue;
      const last = i + parts.length - 1;
      if (!parts.every((part, k) => tokenMatches(tokens[i + k].text, part, single))) continue;

      const lastWord = tokens[last].text;
      if (NEGATION_SUFFIX.some((suffix) => lastWord.endsWith(suffix))) continue;
      const before = tokens[i - 1]?.text;
      if (before !== undefined && NEGATION_BEFORE.has(before)) continue;
      const after = tokens[last + 1]?.text;
      if (after !== undefined && NEGATION_AFTER.has(after)) continue;

      used.add(i);
      hits.push({
        entry,
        original: text.slice(tokens[i].start, tokens[last].end),
        start: tokens[i].start,
        end: tokens[last].end,
      });
    }
  }

  return hits.sort((a, b) => a.start - b.start);
}
