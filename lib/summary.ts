import { PersonResult } from './diet';
import { findingLabel } from './keywords';
import { Finding, Verdict } from './types';

/**
 * Az ítélet-kártya alcíme egy személynél. Csak azokat a szűrőket soroljuk
 * fel, amik ténylegesen kiváltották az összesített ítéletet.
 */
export function summarize(findings: Finding[], overall: Verdict): string {
  const decisive = findings.filter((finding) => finding.verdict === overall);
  const names = decisive.map((finding) => findingLabel(finding.diet).name).join(' és ');
  const from = fromNote(decisive);

  switch (overall) {
    case 'unsafe':
      return `${names} szempontjából nem megfelelő${from}.`;
    case 'unknown':
      return `${names}: ehhez a termékhez nincs elég adat.`;
    case 'caution':
      return `${names} szempontjából érdemes a csomagolást is megnézni${from}.`;
    case 'safe':
      return `${names} szempontjából rendben${from}.`;
  }
}

/**
 * Az alcím több személynél: kinek és melyik szűrője miatt lett ilyen az
 * ítélet – „Nem megfelelő: Panni (Tejfehérje)."
 *
 * A nevet szándékosan nem ragozzuk („Panninak"): egy szabadon beírt névnél a
 * magyar rag gépi eltalálása több hibát hozna, mint amennyit ér.
 */
export function summarizePeople(results: PersonResult[], overall: Verdict): string {
  const judged = results.filter((result) => result.findings.length > 0);
  const decisive = judged.filter((result) => result.overall === overall);

  if (overall === 'safe') {
    return `Mindenkinek rendben${fromNote(decisive.flatMap((result) => result.findings))}.`;
  }

  const who = decisive
    .map((result) => {
      const diets = result.findings
        .filter((finding) => finding.verdict === overall)
        .map((finding) => findingLabel(finding.diet).name);
      return `${result.person.name} (${diets.join(', ')})`;
    })
    .join(', ');
  const from = fromNote(
    decisive.flatMap((result) => result.findings.filter((finding) => finding.verdict === overall)),
  );

  switch (overall) {
    case 'unsafe':
      return `Nem megfelelő: ${who}${from}.`;
    case 'caution':
      return `Érdemes a csomagolást is megnézni: ${who}${from}.`;
    case 'unknown':
      return `Nincs elég adat: ${who}.`;
  }
}

/**
 * Ha az ítéletet a saját jegyzet hozta, azt ki kell mondani: a felhasználó
 * saját feltételezése nem keveredhet össze az adatbázis állításával.
 */
function fromNote(decisive: Finding[]): string {
  const own = decisive.length > 0 && decisive.every((finding) => finding.source === 'note');
  return own ? ' – a saját jegyzeted alapján' : '';
}
