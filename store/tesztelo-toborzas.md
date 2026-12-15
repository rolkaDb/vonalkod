# Tesztelők toborzása – közösen a két apphoz

A Mentes és a Költségvető zárt tesztje **ugyanazokkal az emberekkel** mehet
párhuzamosan: egy felkérés, egy Google-csoport, két tesztelői link. Ez a
fájl a teljes menetet tartalmazza. Az appok saját üzenetei (ha csak az egyiket
kérnéd) a `store/teszteloknek.md` fájlokban vannak a két repóban.

## A szabály röviden

- Legalább **12 tesztelő**, aki **14 egymást követő napon át** be van
  jelentkezve a zárt tesztbe. Ha valaki kilép, és 12 alá csökken a létszám,
  a számlálás újraindulhat → **15-16 embert** szedj össze.
- A Google nézi, hogy **tényleg használják-e** az appot. Ha valaki feltelepíti
  és soha többé nem nyitja meg, az elutasítást hozhat („nem elég aktív
  tesztelés”), és kezdődik egy új 14 nap. Ezért kérjük, hogy a két hét alatt
  többször is nyissák meg.
- A 14 nap után a Play Console-ban kell kérni az éles hozzáférést; ott a
  tesztről kérdeznek (ki tesztelt, milyen visszajelzés jött, mit javítottál).
  Ehhez vezesd a lenti naplót.

## Tesztelői oldal

A **https://mentes-e.hu/teszteles/** oldal mindezt elmagyarázza a
tesztelőknek, így a felkérésben elég ezt a linket elküldeni. Amíg nincs
csoport és Play-link, a gombok helyén „Hamarosan” áll. Ha megvannak, a
`mentes-szerver/site/teszteles/index.html` fájlban a `CSOPORT:` és a
`PLAY-LINKEK:` megjegyzésnél kell kicserélni őket, és újra feltölteni.

## Ütemterv

| Mikor | Mit |
|---|---|
| Most (igazolás előtt is) | Google-csoport létrehozása, felkérés kiküldése, lista vezetése |
| Ha a Play Console engedi | Mindkét app létrehozása, zárt teszt sáv, AAB feltöltése, a csoport megadása tesztelőként |
| A sávok jóváhagyása után | Belépési útmutató kiküldése a két linkkel → innen számít a 14 nap |
| 4–5. nap | Első emlékeztető |
| 9–10. nap | Második emlékeztető, létszám ellenőrzése |
| 15. nap után | Éles hozzáférés kérése mindkét appnál |

A felkérést érdemes **most** kiküldeni: mire a Play-igazolás lezárul, már
megvan a csapat, és a 14 nap rögtön indulhat.

---

## 1. Google-csoport létrehozása (ezt neked kell)

1. Nyisd meg a groups.google.com oldalt a Play Console-hoz használt
   Google-fiókkal → **Csoport létrehozása**.
2. Név: pl. *Mentes és Költségvető tesztelők*. A csoport e-mail-címét írd fel,
   a Play Console-ban ezt adod meg.
3. Beállítások:
   - **Ki kereshet a csoportban:** csak a csoport tagjai
   - **Ki csatlakozhat:** bárki csatlakozhat (így elég elküldeni a linket,
     nem kell egyenként jóváhagynod)
   - **Ki láthatja a tagokat / beszélgetéseket:** csak a kezelők – így a
     tesztelők nem látják egymás e-mail-címét
   - **Ki posztolhat:** csak a kezelők (nem kell, hogy levelezőlista legyen)
4. A csoport címe: `https://groups.google.com/g/<csoportnév>` – ezt a linket
   küldöd a felkérésben.
5. Később, mindkét appnál: **Tesztelés → Zárt tesztelés → Tesztelők →
   Google-csoportok** → a csoport e-mail-címe.

Fontos a tesztelőknek: **azzal a Google-fiókkal** lépjenek be a csoportba,
amelyikkel a telefonjukon a Play Áruház be van jelentkezve.

---

## 2. Felkérés – ezt küldd most

```
Szia!

Csináltam két kis Android-alkalmazást, és szükségem lenne a segítségedre,
hogy kikerülhessenek a Play Áruházba:

• Mentes – beolvassa egy élelmiszer vonalkódját, és megmondja, megfelel-e az
  étrendednek (glutén, laktóz, allergének, vegán)
• Költségvető – egyszerű magyar költségkövető

Egyikben sincs regisztráció vagy hirdetés, és személyes adatot sem kérnek tőled.

A Google előírja, hogy az első kiadás előtt legalább 12 ember két hétig
tesztelje őket. Benne lennél?

Amire szükség van:
• Android telefon
• hogy két hétig fent maradjon rajta a két app, és néha megnyisd őket
  (pár perc hetente bőven elég)

Ha jöhet, lépj be ebbe a csoportba azzal a Google-fiókkal, ami a
telefonodon a Play Áruházhoz tartozik:
[IDE JÖN A GOOGLE-CSOPORT LINKJE]

Ennyi most. Amikor az appok tesztelhetők, küldök egy linket a telepítéshez.
Köszönöm!
```

Rövidebb, ha csak gyorsan írnál valakinek:

```
Szia! Két Android-appomat (élelmiszer-ellenőrző és költségkövető) teszteltetnem
kell 12 emberrel két hétig, hogy kikerülhessenek a Play Áruházba. Benne
lennél? Csak fent kell lennie a telefonodon, és néha megnyitni. Ha igen,
lépj be ide a Google-fiókoddal: [CSOPORT LINKJE]
```

---

## 3. Belépési útmutató – ezt akkor küldd, ha a zárt teszt elindult

```
Indul a teszt, köszönöm, hogy benne vagy! Így telepítheted:

1. Nyisd meg a telefonodon ezt a két linket:
   Mentes:       [MENTES TESZTELŐI LINK]
   Költségvető:  [KÖLTSÉGVETŐ TESZTELŐI LINK]

2. Mindkettőnél nyomd meg a „Tesztelő leszek” (Become a tester) gombot.

3. Ugyanott a Play Áruház linkjével telepítsd az appot. Ha azt írja, hogy
   nem érhető el, várj pár percet, és próbáld újra.

Fontos: a következő 14 napban ne lépj ki a tesztelésből, és ne töröld az
appokat. A Google számolja a napokat, és ha túl kevesen maradunk, előröl
kell kezdeni. Az is számít, hogy használva legyenek, ezért kérlek, hetente
néhányszor nyisd meg őket.

Amit érdemes kipróbálni:

Mentes
• Szűrők: állítsd be, mit kerülsz (pl. glutén, laktóz)
• olvass be pár terméket otthon vagy a boltban
• egy terméknél nyomd meg az „Összetevők beírása” gombot, és fényképezd le
  az összetevőlistát – érdekel, mennyire pontosan ismeri fel
• Szűrők alján: „Mentés mappába”

Költségvető
• vegyél fel pár kiadást és bevételt
• nézd meg a Statisztika fület
• a Profilon állíts be havi keretet, és próbálj ki egy színvilágot

Ha bármi furcsát látsz – rossz ítélet, elcsúszott felirat, összeomlás –,
írd meg nyugodtan (a Mentesnél jó, ha a termék vonalkódját is). Pont ezért
van a teszt.
```

---

## 4. Emlékeztetők

**4–5. nap**

```
Szia! Csak egy gyors emlékeztető: ha van egy perced, nyisd meg a Mentest és a
Költségvetőt a héten – olvass be egy terméket, vegyél fel egy kiadást. A
Google nézi, hogy használják-e őket. Ha bármi furcsát láttál, írd meg!
Köszi!
```

**9–10. nap**

```
Szia! Már csak pár nap van hátra a tesztből – kérlek, még ne töröld az
appokat, és nyisd meg őket egyszer-kétszer. Van bármi, ami zavart vagy nem
volt érthető? Minden visszajelzés jól jön.
```

**A 14. nap után**

```
Vége a tesztnek, nagyon köszönöm a segítséget! Az appok fent maradhatnak,
ugyanúgy frissülni fognak, mint eddig. Ha kikerülnek a Play Áruházba,
szólok.
```

---

## 5. Lista a tesztelőkről

Vezesd táblázatban vagy jegyzetben. A Play Console csak a létszámot mutatja,
név szerint nem, ezért ebből látod, kit kell megkeresni.

| Név | Csatlakozott a csoporthoz | Mentes telepítve | Költségvető telepítve | Megjegyzés |
|---|---|---|---|---|
| | | | | |

---

## 6. Ha nincs meg a 15–16 ember

- **Ismerősök ismerősei:** a rövid üzenetet mások is továbbküldhetik. Aki
  allergiás vagy gluténérzékeny, a Mentesnél különösen értékes.
- **Facebook-csoportok:** gluténmentes, laktózmentes, vegán csoportok – a
  Mentes nekik készült, sokan szívesen kipróbálják. Csak ott posztolj, ahol a
  szabályok megengedik.
- **Tesztelőcserés közösségek:** fejlesztők, akik ugyanebben a cipőben
  járnak, és kölcsönösen tesztelik egymás appjait (pl. Reddit
  r/AndroidClosedTesting, valamint Discord-szerverek). Itt cserébe neked is
  telepítened kell az ő appjaikat, és két hétig fent tartanod.
- **Fizetős „12 tesztelő” szolgáltatások:** nem ajánlom. Gyakran csak
  telepítenek, nem használnak, és a Google elutasíthatja az éles kérelmet a
  gyenge aktivitás miatt.

---

## 7. Napló az éles hozzáférés kérelméhez

A 14 nap után a Google kérdez a tesztről: hogyan találtad a tesztelőket,
mennyire használták az appot, milyen visszajelzést kaptál, és mit változtattál
miatta. Ide írd fel menet közben:

| Dátum | App | Ki | Visszajelzés | Mit csináltam vele |
|---|---|---|---|---|
| | | | | |

Ha egy visszajelzés alapján javítasz és új buildet töltesz fel a zárt
tesztbe, az jó jel a Google-nak: látszik, hogy a teszt valódi volt. A
tesztelők az új verziót automatikusan megkapják, a 14 nap nem indul újra.
