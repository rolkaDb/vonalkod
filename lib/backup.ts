import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { backupFileName, BackupData, BackupError, parseBackup, serializeBackup } from './backup-format';

export { BackupError } from './backup-format';
export type { BackupData } from './backup-format';

/**
 * Mentés egy, a felhasználó által kiválasztott mappába (pl. Documents).
 *
 * A Letöltések (Download) gyökerét az Android 11+ ebben a választóban nem
 * engedi („Can't use this folder”), ezért a felületen a Documents mappát
 * javasoljuk – emulátoron ellenőrizve.
 *
 * Ez az elsődleges út, mert **fiók nélkül is működik**: a megosztó ablak egy
 * Google-fiók nélküli telefonon csak Drive-ot, Gmailt és Quick Share-t kínál,
 * helyi mentést nem. A mappaválasztó a rendszer saját ablaka; az app csak a
 * kiválasztott mappába ír, máshoz nem fér hozzá.
 *
 * @returns a fájl neve, vagy `null`, ha a felhasználó megszakította
 */
export async function saveBackupToFolder(data: BackupData): Promise<string | null> {
  let folder: Awaited<ReturnType<typeof Directory.pickDirectoryAsync>>;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isCancel(error)) return null;
    throw new BackupError('A mappaválasztó nem nyílt meg.');
  }

  try {
    const name = backupFileName();
    folder.createFile(name, 'application/json').write(serializeBackup(data));
    return name;
  } catch {
    throw new BackupError(
      'Ebbe a mappába nem sikerült írni. Válassz egy másikat, pl. a Documents mappát.',
    );
  }
}

function isCancel(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: string }).code ?? '';
  return /cancel/i.test(`${code} ${error.message}`);
}

/**
 * Mentés megosztással: fájlba írjuk, majd megnyitjuk a rendszer megosztóját,
 * ahol a felhasználó dönti el, hova kerüljön (Drive, e-mail…).
 *
 * A gyorsítótár-könyvtárba írunk, mert a fájl csak a megosztás idejére kell –
 * onnantól a választott alkalmazásé. Az app maga sehova nem tölti fel.
 *
 * @returns a fájl neve
 */
export async function shareBackup(data: BackupData): Promise<string> {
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
