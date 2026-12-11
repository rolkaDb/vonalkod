import { evaluatePeople, overallOfPeople, verdictMapOfPeople } from '../diet';
import {
  addPerson,
  checkPersonName,
  removePerson,
  renamePerson,
  toggleActive,
  updatePerson,
} from '../people';
import { summarize, summarizePeople } from '../summary';
import { DEFAULT_PROFILE, MAX_PEOPLE, Product, Profile } from '../types';

function product(overrides: Partial<Product> = {}): Product {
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
    ingredientsText: null,
    ingredientsLang: 'hu',
    translation: null,
    ...overrides,
  };
}

/** „Én" (glutén + laktóz, alapérték) és „Panni" (csak tejfehérje). */
function family(): Profile {
  const added = addPerson(DEFAULT_PROFILE, 'Panni', 'panni');
  if (typeof added === 'string') throw new Error(added);
  return updatePerson(added, 'panni', (person) => ({
    ...person,
    diets: { ...person.diets, milk: true },
  }));
}

describe('személyek kezelése', () => {
  it('új személynél egy szűrő sincs bekapcsolva', () => {
    const profile = addPerson(DEFAULT_PROFILE, '  Panni ', 'panni') as Profile;
    const panni = profile.people[1];
    expect(panni.name).toBe('Panni');
    expect(Object.values(panni.diets).some(Boolean)).toBe(false);
    expect(panni.active).toBe(true);
  });

  it('a nevet ellenőrzi', () => {
    expect(checkPersonName('', DEFAULT_PROFILE.people).ok).toBe(false);
    expect(checkPersonName('x'.repeat(21), DEFAULT_PROFILE.people).ok).toBe(false);
    expect(addPerson(DEFAULT_PROFILE, 'ÉN')).toBe('Ilyen nevű személy már van.');
  });

  it('a létszám korlátos', () => {
    let profile: Profile = DEFAULT_PROFILE;
    for (let i = 1; i < MAX_PEOPLE; i++) profile = addPerson(profile, `N${i}`, `p${i}`) as Profile;
    expect(addPerson(profile, 'Még egy')).toBe(`Legfeljebb ${MAX_PEOPLE} személy lehet.`);
  });

  it('átnevezésnél önmagával nem ütközik', () => {
    const profile = renamePerson(family(), 'panni', 'panni') as Profile;
    expect(profile.people[1].name).toBe('panni');
    expect(renamePerson(family(), 'panni', 'én')).toBe('Ilyen nevű személy már van.');
  });

  it('az utolsó személy nem törölhető', () => {
    expect(removePerson(DEFAULT_PROFILE, 'en')).toBe(DEFAULT_PROFILE);
    expect(removePerson(family(), 'en').people.map((person) => person.name)).toEqual(['Panni']);
  });

  it('törlés után is marad figyelt személy', () => {
    const onlyMeWatched = toggleActive(family(), 'panni');
    const people = removePerson(onlyMeWatched, 'en').people;
    expect(people[0].active).toBe(true);
  });

  it('az utolsó figyelt személyt nem lehet kikapcsolni', () => {
    const profile = toggleActive(family(), 'panni');
    expect(profile.people.map((person) => person.active)).toEqual([true, false]);
    expect(toggleActive(profile, 'en')).toBe(profile);
  });
});

describe('ítélet több személyre', () => {
  const lactoseFreeMilk = product({
    ingredientsText: 'laktózmentes tej',
    labelTags: ['en:lactose-free'],
    allergenTags: ['en:milk'],
  });

  it('mindenkit a saját szűrői szerint ítél meg', () => {
    const results = evaluatePeople(lactoseFreeMilk, null, family());
    expect(results.map((result) => [result.person.name, result.overall])).toEqual([
      ['Én', 'safe'],
      ['Panni', 'unsafe'],
    ]);
    expect(overallOfPeople(results)).toBe('unsafe');
  });

  it('a nem figyelt személy kimarad', () => {
    const results = evaluatePeople(lactoseFreeMilk, null, toggleActive(family(), 'panni'));
    expect(results.map((result) => result.person.name)).toEqual(['Én']);
    expect(overallOfPeople(results)).toBe('safe');
  });

  it('az előzménybe étrendenként a rosszabb ítélet kerül', () => {
    // Ugyanaz a nyomnyi tej: Énnek óvatos, a szigorú Panninak tiltott.
    const traces = product({ ingredientsText: 'rizs', traceTags: ['en:milk'] });
    const profile = updatePerson(family(), 'panni', (person) => ({
      ...person,
      strict: true,
      diets: { ...person.diets, lactose: true },
    }));
    const map = verdictMapOfPeople(evaluatePeople(traces, null, profile));
    expect(map.lactose).toBe('unsafe');
    expect(map.gluten).toBe('safe');
    expect(map.milk).toBe('unsafe');
  });

  it('személy nélkül nincs mit mondani', () => {
    expect(overallOfPeople([])).toBe('unknown');
  });
});

describe('összefoglaló több személyre', () => {
  const lactoseFreeMilk = product({
    ingredientsText: 'laktózmentes tej',
    labelTags: ['en:lactose-free'],
    allergenTags: ['en:milk'],
  });

  it('megnevezi, kinek és melyik szűrője miatt nem jó', () => {
    const results = evaluatePeople(lactoseFreeMilk, null, family());
    expect(summarizePeople(results, overallOfPeople(results))).toBe(
      'Nem megfelelő: Panni (Tejfehérje).',
    );
  });

  it('ha mindenkinek jó, egyben mondja ki', () => {
    const rice = product({ ingredientsText: 'rizs, víz, só' });
    const results = evaluatePeople(rice, null, family());
    expect(summarizePeople(results, overallOfPeople(results))).toBe('Mindenkinek rendben.');
  });

  it('a szűrő nélküli személy nem rontja el az ítéletet', () => {
    const withEmpty = addPerson(family(), 'Vendég', 'vendeg') as Profile;
    const rice = product({ ingredientsText: 'rizs, víz, só' });
    const results = evaluatePeople(rice, null, withEmpty);
    expect(results).toHaveLength(3);
    expect(overallOfPeople(results)).toBe('safe');
  });

  it('egy személynél a megszokott mondat marad', () => {
    const [me] = evaluatePeople(lactoseFreeMilk, null, DEFAULT_PROFILE);
    expect(summarize(me.findings, me.overall)).toBe('Glutén és Laktóz szempontjából rendben.');
  });
});
