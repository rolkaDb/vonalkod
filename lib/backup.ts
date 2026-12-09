import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { backupFileName, BackupData, BackupError, parseBackup, serializeBackup } from './backup-format';

export { BackupError } from './backup-format';
export type { BackupData } from './backup-format';

/**
 * Mentés készítése: fájlba írjuk, majd megnyitjuk a rendszer megosztóját, ahol
 * a felhasználó dönti el, hova kerüljön (Fájlok, Drive, e-mail…).
 *
 * A gyorsítótár-könyvtárba írunk, mert a fájl csak a megosztás idejére kell –
 * onnantól a választott alkalmazásé. Az app maga sehova nem tölti fel.
 *
 * @returns a fájl neve
 */
export async function exportBackup(data: BackupData): Promise<string> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new BackupError('Ezen a készüléken nem érhető el a megosztás.');
  }

  const name = backupFileName();
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(serializeBackup(data));

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Mentes – mentésfájl',
  });

  return name;
}

/**
 * Mentésfájl kiválasztása és beolvasása. Az adatot még **nem** írja be az
 * appba: a hívó előbb megmutatja, mi van benne, és rákérdez.
 *
 * Szándékosan minden fájltípust engedünk: a JSON-szűrő egyes fájlkezelőkben
 * semmit nem enged kijelölni. A tartalom alapján utasítunk vissza, érthető
 * üzenettel.
 *
 * @returns a beolvasott adat, vagy `null`, ha a felhasználó megszakította
 */
export async function pickBackup(): Promise<BackupData | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets?.length) return null;

  let text: string;
  try {
    text = await new File(result.assets[0].uri).text();
  } catch {
    throw new BackupError('A fájlt nem sikerült megnyitni.');
  }
  return parseBackup(text);
}
