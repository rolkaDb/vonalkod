import { parseProfile } from '../storage';
import { DEFAULT_DIETS, DEFAULT_PROFILE, MAX_PEOPLE } from '../types';

describe('parseProfile', () => {
  it('üres mentésnél az alapértelmezést adja: egy személy, „Én"', () => {
    expect(parseProfile(null)).toEqual(DEFAULT_PROFILE);
    expect(parseProfile(null).people.map((person) => person.name)).toEqual(['Én']);
  });

  it('alapból csak a glutén és a laktóz van bekapcsolva', () => {
    const { diets } = parseProfile(null).people[0];
    expect(diets.gluten).toBe(true);
    expect(diets.lactose).toBe(true);
    expect(diets.milk).toBe(false);
    expect(diets.vegan).toBe(false);
  });

  it('a szigorú mód és a hang alapból ki van kapcsolva', () => {
    const profile = parseProfile(null);
    expect(profile.people[0].strict).toBe(false);
    expect(profile.speak).toBe(false);
  });

  it('sérült JSON-nál nem dob hibát', () => {
    expect(parseProfile('{ ez nem json')).toEqual(DEFAULT_PROFILE);
    expect(parseProfile('[1,2,3]')).toEqual(DEFAULT_PROFILE);
  });

  it('az alapértéket nem lehet a visszaadott példányon át elrontani', () => {
    parseProfile(null).people[0].diets.egg = true;
    expect(DEFAULT_PROFILE.people[0].diets.egg).toBe(false);
  });

  describe('a profilok előtti alak', () => {
    it('egyetlen „Én" személy lesz belőle, változatlan beállításokkal', () => {
      const profile = parseProfile(
        '{"diets":{"gluten":false,"egg":true},"strict":true,"speak":true,"custom":["méz"]}',
      );
      expect(profile.people).toHaveLength(1);
      const [me] = profile.people;
      expect(me.name).toBe('Én');
      expect(me.active).toBe(true);
      expect(me.diets.gluten).toBe(false);
      expect(me.diets.egg).toBe(true);
      expect(me.diets.lactose).toBe(true); // érintetlen, marad az alapérték
      expect(me.strict).toBe(true);
      expect(me.custom).toEqual(['méz']);
      expect(profile.speak).toBe(true);
    });

    it('a rossz típusú mezőt az alapértelmezéssel pótolja', () => {
      const [me] = parseProfile('{"diets":{"gluten":"igen"},"strict":"persze"}').people;
      expect(me.diets.gluten).toBe(true);
      expect(me.strict).toBe(false);
    });

    it('az ismeretlen kulcsokat eldobja', () => {
      const [me] = parseProfile('{"diets":{"gluten":false,"mogyoro":true}}').people;
      expect(me.diets).toEqual({ ...DEFAULT_DIETS, gluten: false });
    });

    it('a legelső, lapos alakot is érti', () => {
      const [me] = parseProfile('{"gluten":true,"lactose":false}').people;
      expect(me.diets.gluten).toBe(true);
      expect(me.diets.lactose).toBe(false);
      expect(me.diets.sesame).toBe(false);
    });
  });

  describe('a mostani alak', () => {
    const two = JSON.stringify({
      speak: true,
      people: [
        { id: 'en', name: 'Én', diets: { gluten: true }, strict: false, custom: [], active: true },
        { id: 'p1', name: 'Panni', diets: { milk: true }, strict: true, custom: ['méz'], active: false },
      ],
    });

    it('minden személyt visszaolvas', () => {
      const profile = parseProfile(two);
      expect(profile.speak).toBe(true);
      expect(profile.people.map((person) => person.name)).toEqual(['Én', 'Panni']);
      const panni = profile.people[1];
      expect(panni.diets.milk).toBe(true);
      expect(panni.diets.gluten).toBe(false); // új személynél nincs alapból bekapcsolt szűrő
      expect(panni.strict).toBe(true);
      expect(panni.custom).toEqual(['méz']);
      expect(panni.active).toBe(false);
    });

    it('ha senki nincs figyelve, az első személyt figyeli', () => {
      const raw = JSON.stringify({
        people: [
          { id: 'a', name: 'A', active: false },
          { id: 'b', name: 'B', active: false },
        ],
      });
      expect(parseProfile(raw).people.map((person) => person.active)).toEqual([true, false]);
    });

    it('az ütköző azonosítót és nevet kijavítja', () => {
      const raw = JSON.stringify({
        people: [
          { id: 'x', name: 'Anna' },
          { id: 'x', name: 'anna' },
        ],
      });
      const people = parseProfile(raw).people;
      expect(new Set(people.map((person) => person.id)).size).toBe(2);
      expect(people[1].name).toBe('2. személy');
    });

    it('a túl sok személyt levágja, az üres listát pótolja', () => {
      const many = Array.from({ length: MAX_PEOPLE + 3 }, (_, i) => ({ id: `p${i}`, name: `N${i}` }));
      expect(parseProfile(JSON.stringify({ people: many })).people).toHaveLength(MAX_PEOPLE);
      expect(parseProfile('{"people":[]}').people.map((person) => person.name)).toEqual(['Én']);
    });
  });
});
