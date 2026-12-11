import { cleanCustomList } from './custom';
import {
  DEFAULT_DIETS,
  DEFAULT_PERSON,
  DIET_KEYS,
  DietSwitches,
  MAX_PEOPLE,
  Person,
  PERSON_NAME_MAX,
  Profile,
} from './types';

/**
 * Személyek kezelése – tiszta függvények, hogy a mentés visszaolvasása és a
 * felület műveletei ugyanazokkal a szabályokkal dolgozzanak:
 *
 * - mindig van legalább egy személy;
 * - mindig van legalább egy, akire figyelünk (`active`);
 * - a nevek egyediek, kis- és nagybetűtől függetlenül.
 */

const NO_DIETS: DietSwitches = Object.fromEntries(
  DIET_KEYS.map((diet) => [diet, false]),
) as DietSwitches;

function nameKey(name: string): string {
  return name.toLocaleLowerCase('hu');
}

export type NameCheck = { ok: true; name: string } | { ok: false; message: string };

/** Megfelel-e a név; `exceptId` az átnevezett személy, akivel nem ütközhet önmaga. */
export function checkPersonName(raw: string, people: Person[], exceptId?: string): NameCheck {
  const name = raw.replace(/\s+/g, ' ').trim();
  if (name.length === 0) return { ok: false, message: 'Adj meg egy nevet.' };
  if (name.length > PERSON_NAME_MAX) {
    return { ok: false, message: `Legfeljebb ${PERSON_NAME_MAX} karakter lehet.` };
  }
  const taken = people.some(
    (person) => person.id !== exceptId && nameKey(person.name) === nameKey(name),
  );
  if (taken) return { ok: false, message: 'Ilyen nevű személy már van.' };
  return { ok: true, name };
}

/** Legalább egy személyre figyelnünk kell, különben minden beolvasás üres lenne. */
function ensureActive(people: Person[]): Person[] {
  if (people.some((person) => person.active)) return people;
  return people.map((person, index) => (index === 0 ? { ...person, active: true } : person));
}

export function newPersonId(): string {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Új személy. Szándékosan **egy szűrő sincs bekapcsolva**: egy családtagnál
 * nem tudhatjuk, mire érzékeny, és a „glutén + laktóz" alapérték a gyereknél
 * félrevezető pirosat adna.
 */
export function addPerson(profile: Profile, rawName: string, id = newPersonId()): Profile | string {
  if (profile.people.length >= MAX_PEOPLE) return `Legfeljebb ${MAX_PEOPLE} személy lehet.`;
  const check = checkPersonName(rawName, profile.people);
  if (!check.ok) return check.message;
  const person: Person = {
    id,
    name: check.name,
    diets: { ...NO_DIETS },
    strict: false,
    custom: [],
    active: true,
  };
  return { ...profile, people: [...profile.people, person] };
}

export function renamePerson(profile: Profile, id: string, rawName: string): Profile | string {
  const check = checkPersonName(rawName, profile.people, id);
  if (!check.ok) return check.message;
  return updatePerson(profile, id, (person) => ({ ...person, name: check.name }));
}

/** Az utolsó személy nem törölhető. */
export function removePerson(profile: Profile, id: string): Profile {
  if (profile.people.length <= 1) return profile;
  const people = profile.people.filter((person) => person.id !== id);
  return { ...profile, people: ensureActive(people) };
}

/** Az utolsó figyelt személyt nem lehet kikapcsolni. */
export function toggleActive(profile: Profile, id: string): Profile {
  const person = profile.people.find((candidate) => candidate.id === id);
  if (!person) return profile;
  const activeCount = profile.people.filter((candidate) => candidate.active).length;
  if (person.active && activeCount <= 1) return profile;
  return updatePerson(profile, id, (current) => ({ ...current, active: !current.active }));
}

export function updatePerson(
  profile: Profile,
  id: string,
  change: (person: Person) => Person,
): Profile {
  return {
    ...profile,
    people: profile.people.map((person) => (person.id === id ? change(person) : person)),
  };
}

export function findPerson(profile: Profile, id: string | null): Person {
  return profile.people.find((person) => person.id === id) ?? profile.people[0];
}

export function activePeople(profile: Profile): Person[] {
  return profile.people.filter((person) => person.active);
}

// --- Visszaolvasás ---------------------------------------------------------

function parseDiets(value: unknown, base: DietSwitches): DietSwitches {
  const diets = { ...base };
  if (typeof value !== 'object' || value === null) return diets;
  const switches = value as Record<string, unknown>;
  for (const key of DIET_KEYS) {
    if (typeof switches[key] === 'boolean') diets[key] = switches[key] as boolean;
  }
  return diets;
}

function parsePerson(value: unknown, index: number, taken: Person[]): Person | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;

  const fallbackName = index === 0 ? DEFAULT_PERSON.name : `${index + 1}. személy`;
  const named = typeof raw.name === 'string' ? checkPersonName(raw.name, taken) : null;
  const name = named?.ok ? named.name : fallbackName;

  const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
  const idFree = rawId.length > 0 && rawId.length <= 40 && !taken.some((p) => p.id === rawId);

  return {
    id: idFree ? rawId : `p${index}`,
    name,
    diets: parseDiets(raw.diets, NO_DIETS),
    strict: raw.strict === true,
    custom: Array.isArray(raw.custom) ? cleanCustomList(raw.custom) : [],
    active: raw.active !== false,
  };
}

/**
 * A mentett beállítás visszaolvasása. Háromféle alakot ismer:
 *
 * - a mostanit: `{ people: [...], speak }`;
 * - a profilok előttit: `{ diets, strict, speak, custom }` – ebből egyetlen
 *   „Én" nevű személy lesz, a beállításai változatlanok;
 * - a legelsőt, ahol a mentés maga volt a kapcsolók térképe
 *   (`{"gluten":true,…}`).
 *
 * Hibás elemnél az alapértékkel pótol, soha nem dob: a beállítás elvesztése
 * nem ér egy összeomlást.
 */
export function profileFromJson(parsed: unknown): Profile {
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return defaultProfile();
  }
  const raw = parsed as Record<string, unknown>;
  const speak = raw.speak === true;

  if (Array.isArray(raw.people)) {
    const people: Person[] = [];
    for (const item of raw.people) {
      if (people.length >= MAX_PEOPLE) break;
      const person = parsePerson(item, people.length, people);
      if (person) people.push(person);
    }
    if (people.length === 0) return { ...defaultProfile(), speak };
    return { people: ensureActive(people), speak };
  }

  // Profilok előtti mentés: egyetlen személy, ugyanazokkal a beállításokkal.
  const legacyFlat = typeof raw.diets !== 'object' || raw.diets === null;
  const person: Person = {
    ...DEFAULT_PERSON,
    diets: parseDiets(legacyFlat ? raw : raw.diets, DEFAULT_DIETS),
    strict: raw.strict === true,
    custom: Array.isArray(raw.custom) ? cleanCustomList(raw.custom) : [],
  };
  return { people: [person], speak };
}

/** Friss példány: a hívó módosíthatja anélkül, hogy az alapértéket elrontaná. */
function defaultProfile(): Profile {
  return { people: [{ ...DEFAULT_PERSON, diets: { ...DEFAULT_DIETS }, custom: [] }], speak: false };
}
