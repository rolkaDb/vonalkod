import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseCache, ProductCache } from './cache';
import { FavoriteMap, parseFavorites } from './favorites';
import { HistoryEntry, parseHistory } from './history';
import { NoteMap, parseNotes } from './notes';
import { profileFromJson } from './people';
import { DEFAULT_PROFILE, Profile } from './types';

const PROFILE_KEY = 'mentes.profile.v1';
const HISTORY_KEY = 'mentes.history.v1';
const NOTES_KEY = 'mentes.notes.v1';
const CACHE_KEY = 'mentes.cache.v1';
const FAVORITES_KEY = 'mentes.favorites.v1';

/**
 * A mentett beállítás visszaolvasása (a szabályok a `people.ts`-ben).
 * Sérült JSON-nál az alapértelmezéssel indulunk, soha nem dobunk hibát.
 */
export function parseProfile(raw: string | null): Profile {
  if (!raw) return profileFromJson(null);
  try {
    return profileFromJson(JSON.parse(raw));
  } catch {
    return profileFromJson(null);
  }
}

export async function loadProfile(): Promise<Profile> {
  try {
    return parseProfile(await AsyncStorage.getItem(PROFILE_KEY));
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export async function saveProfile(profile: Profile): Promise<void> {
  try {
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // A mentés bukása nem befolyásolja a futó munkamenetet.
  }
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  try {
    return parseHistory(await AsyncStorage.getItem(HISTORY_KEY));
  } catch {
    return [];
  }
}

export async function saveHistory(history: HistoryEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // lásd fent
  }
}

export async function loadNotes(): Promise<NoteMap> {
  try {
    return parseNotes(await AsyncStorage.getItem(NOTES_KEY));
  } catch {
    return {};
  }
}

export async function saveNotes(notes: NoteMap): Promise<void> {
  try {
    await AsyncStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch {
    // lásd fent
  }
}

export async function loadCache(): Promise<ProductCache> {
  try {
    return parseCache(await AsyncStorage.getItem(CACHE_KEY));
  } catch {
    return {};
  }
}

export async function saveCache(cache: ProductCache): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // lásd fent
  }
}

export async function loadFavorites(): Promise<FavoriteMap> {
  try {
    return parseFavorites(await AsyncStorage.getItem(FAVORITES_KEY));
  } catch {
    return {};
  }
}

export async function saveFavorites(favorites: FavoriteMap): Promise<void> {
  try {
    await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  } catch {
    // lásd fent
  }
}
