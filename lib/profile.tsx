import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { checkCustomWord } from './custom';
import * as people from './people';
import { loadProfile, saveProfile } from './storage';
import { DEFAULT_PROFILE, DietKey, Profile } from './types';

type ProfileContextValue = {
  profile: Profile;
  /** Amíg false, az AsyncStorage-ból még nem olvastuk vissza a mentett állapotot. */
  ready: boolean;
  toggleDiet: (personId: string, diet: DietKey) => void;
  toggleStrict: (personId: string) => void;
  toggleSpeak: () => void;
  /** Saját kerülendő szó felvétele. Hibánál a hibaüzenetet adja vissza. */
  addCustom: (personId: string, word: string) => string | null;
  removeCustom: (personId: string, word: string) => void;
  /** Új személy. Sikernél az azonosítóját, hibánál `{ error }`-t ad vissza. */
  addPerson: (name: string) => { id: string } | { error: string };
  /** Hibánál a hibaüzenetet adja vissza. */
  renamePerson: (personId: string, name: string) => string | null;
  removePerson: (personId: string) => void;
  /** Figyeljünk-e rá a beolvasásnál. */
  toggleActive: (personId: string) => void;
  /** Mentésfájl visszatöltésekor: a teljes beállítás cseréje. */
  replaceProfile: (profile: Profile) => void;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    loadProfile().then((stored) => {
      if (!active) return;
      setProfile(stored);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  /**
   * Minden módosítás ezen megy át. A függvényalak miatt a gyors egymás utáni
   * koppintások nem írják felül egymást, és minden változás mentődik.
   */
  const change = useCallback((update: (current: Profile) => Profile) => {
    setProfile((current) => {
      const next = update(current);
      if (next !== current) void saveProfile(next);
      return next;
    });
  }, []);

  const toggleDiet = useCallback(
    (personId: string, diet: DietKey) =>
      change((current) =>
        people.updatePerson(current, personId, (person) => ({
          ...person,
          diets: { ...person.diets, [diet]: !person.diets[diet] },
        })),
      ),
    [change],
  );

  const toggleStrict = useCallback(
    (personId: string) =>
      change((current) =>
        people.updatePerson(current, personId, (person) => ({ ...person, strict: !person.strict })),
      ),
    [change],
  );

  const toggleSpeak = useCallback(
    () => change((current) => ({ ...current, speak: !current.speak })),
    [change],
  );

  // A hibát visszaadó műveletek a jelenlegi állapoton ellenőriznek, hogy az
  // üzenet azonnal visszamehessen a beviteli mezőhöz.
  const addCustom = useCallback(
    (personId: string, raw: string): string | null => {
      const person = people.findPerson(profile, personId);
      const check = checkCustomWord(raw, person.custom);
      if (!check.ok) return check.message;
      change((current) =>
        people.updatePerson(current, personId, (target) =>
          target.custom.includes(check.word)
            ? target
            : { ...target, custom: [...target.custom, check.word] },
        ),
      );
      return null;
    },
    [profile, change],
  );

  const removeCustom = useCallback(
    (personId: string, word: string) =>
      change((current) =>
        people.updatePerson(current, personId, (person) => ({
          ...person,
          custom: person.custom.filter((item) => item !== word),
        })),
      ),
    [change],
  );

  const addPerson = useCallback(
    (name: string): { id: string } | { error: string } => {
      const id = people.newPersonId();
      const result = people.addPerson(profile, name, id);
      if (typeof result === 'string') return { error: result };
      change(() => result);
      return { id };
    },
    [profile, change],
  );

  const renamePerson = useCallback(
    (personId: string, name: string): string | null => {
      const result = people.renamePerson(profile, personId, name);
      if (typeof result === 'string') return result;
      change(() => result);
      return null;
    },
    [profile, change],
  );

  const removePerson = useCallback(
    (personId: string) => change((current) => people.removePerson(current, personId)),
    [change],
  );

  const toggleActive = useCallback(
    (personId: string) => change((current) => people.toggleActive(current, personId)),
    [change],
  );

  const replaceProfile = useCallback((next: Profile) => {
    setProfile(next);
    void saveProfile(next);
  }, []);

  const value = useMemo(
    () => ({
      profile,
      ready,
      toggleDiet,
      toggleStrict,
      toggleSpeak,
      addCustom,
      removeCustom,
      addPerson,
      renamePerson,
      removePerson,
      toggleActive,
      replaceProfile,
    }),
    [
      profile,
      ready,
      toggleDiet,
      toggleStrict,
      toggleSpeak,
      addCustom,
      removeCustom,
      addPerson,
      renamePerson,
      removePerson,
      toggleActive,
      replaceProfile,
    ],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const context = useContext(ProfileContext);
  if (!context) throw new Error('A useProfile csak ProfileProvider-en belül használható.');
  return context;
}
