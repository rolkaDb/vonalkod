import { additiveByCode, parseECode } from './additives';
import {
  NEGATION_AFTER,
  NEGATION_BEFORE,
  NEGATION_SUFFIX,
  tokenizeWithOffsets,
} from './text';

/**
 * Saját kerülendő szavak: amit a beépített 21 szűrő nem fed le (pálmaolaj,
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

/**
 * Az adalék nevénél csak ezek a végződések jöhetnek a szó után („aszpartámot",
 * „szorbittal"). Szabad előtag-egyezés itt veszélyes lenne: a „szorbit" a
 * „szorbitán" emulgeálószert is megtalálná.
 */
const NAME_SUFFIXES = ['', 't', 'ot', 'et', 'at', 'al', 'el', 'tal', 'tel', 'val', 'vel', 's'];

/** Az E-szám pontosan egyezik-e: az „e160" az „e160a"-t is, az „e110" az „e1105"-öt nem. */
function codeMatches(token: string, code: string): boolean {
  if (token === code) return true;
  return /\d$/.test(code) && token.length === code.length + 1 && token.startsWith(code) &&
    /[a-z]/.test(token.charAt(code.length));
}

type Matcher = (tokens: string[], at: number) => number;

/** Hány szót fed le az egyezés az `at` pozíciótól (0 = nincs egyezés). */
function matcherFor(entry: string): Matcher {
  const code = parseECode(entry);
  if (code === null) {
    const parts = entryTokens(entry);
    const single = parts.length === 1;
    return (tokens, at) =>
      parts.length > 0 &&
      at + parts.length <= tokens.length &&
      parts.every((part, k) => tokenMatches(tokens[at + k], part, single))
        ? parts.length
        : 0;
  }

  // E-szám: maga a kód, és ha ismerjük, az adalék nevei is.
  const names = (additiveByCode(code)?.aliases ?? []).map((alias) => alias.split(' '));
  return (tokens, at) => {
    if (codeMatches(tokens[at], code)) return 1;
    for (const name of names) {
      if (at + name.length > tokens.length) continue;
      const last = name.length - 1;
      const ok = name.every((part, k) =>
        k < last
          ? tokens[at + k] === part
          : tokens[at + k].startsWith(part) &&
            NAME_SUFFIXES.includes(tokens[at + k].slice(part.length)),
      );
      if (ok) return name.length;
    }
    return 0;
  };
}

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
 *
 * Az E-számot („E621", „E 621") pontosan keressük, és ha ismerjük az adalékot,
 * a nevén is („nátrium-glutamát").
 */
export function findCustomHits(text: string, entries: string[]): CustomHit[] {
  const tokens = tokenizeWithOffsets(text);
  const hits: CustomHit[] = [];
  const used = new Set<number>();

  const words = tokens.map((token) => token.text);

  for (const entry of entries) {
    const match = matcherFor(entry);

    for (let i = 0; i < tokens.length; i++) {
      if (used.has(i)) continue;
      const length = match(words, i);
      if (length === 0) continue;
      const last = i + length - 1;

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
