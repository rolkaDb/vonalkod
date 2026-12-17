# Telefonnap: a két app a Play Console-ba, lépésről lépésre

Akkor kell, amikor a Play Console már engedi létrehozni az appokat (megvan a
személyazonosítás és az eszközigazolás). Ez a lap csak a **sorrendet** adja;
a beírandó szövegek és az űrlapok válaszai a két app saját
`store/play-listing.md` fájljában vannak, ide csak hivatkozunk rájuk.

Előbb a Mentes, utána a Költségvető: a második már tíz perc, mert ugyanazok a
képernyők jönnek.

Becsült idő: kb. 1–1,5 óra a két app együtt, a Play-ellenőrzés várakozása nélkül.

---

## 0. Build (AAB) – ezt tisztázzuk legelőször

A Play csak AAB-t fogad, és az **első feltöltés aláíró kulcsa** lesz az app
feltöltési kulcsa örökre. Ezért mindkét appot az **EAS-nél tárolt kulccsal**
kell aláírni (azzal készültek a korábbi AAB-k is), különben a későbbi
EAS-buildeket a Play visszadobná.

A `D:\Android\letoltes` mappában lévő `mentes-v7.aab` és `koltsegveto-v3.aab`
**elavult**, ne ezeket töltsd fel (hiányzik belőlük a fordítás, a zár, a
keresés, a célok és a mai két javítás).

Két út:

| | Mikor | Mi kell hozzá |
|---|---|---|
| **A) EAS, 2027-01-01-től** | Január 1-jén újra van 15 ingyenes Android-build | Semmi. Én indítom: `npx eas-cli build --platform android --profile production` mindkét appban (kb. 20–30 perc). |
| **B) Helyi build most** | Ha nem akarsz januárig várni | A feltöltési kulcsot **neked** kell letöltened: mindkét appban `npx eas-cli credentials --platform android` → *production* → *Download existing keystore*. A kapott fájlt és jelszavait én nem látom; a gépen beállítjuk, hogy a helyi build azzal írjon alá. |

A verziószám: a Mentesé az `app.json`-ban **8**, a Költségvetőé az EAS-nél
számolódik (remote), azzal nincs teendő.

---

## 1. Az app létrehozása (mindkettőnél)

Play Console → **Alkalmazás létrehozása**:

| Mező | Mentes | Költségvető |
|---|---|---|
| Alkalmazás neve | Mentes | Költségvető |
| Alapértelmezett nyelv | Magyar – hu-HU | Magyar – hu-HU |
| Alkalmazás vagy játék | Alkalmazás | Alkalmazás |
| Ingyenes vagy fizetős | Ingyenes | Ingyenes |

A két nyilatkozatot (fejlesztői irányelvek, amerikai exportszabályok) pipáld
be. **Az „ingyenes” később nem változtatható fizetősre**; ha egyszer prémium
kell, az alkalmazáson belüli vásárlással megy, ez nem zárja ki.

---

## 2. „Az alkalmazás beállítása” feladatlista

A Console kezdőlapján egy feladatlista jön. Mindegyik válasza kész:

| Feladat | Mentes | Költségvető |
|---|---|---|
| Adatvédelmi irányelvek | `https://mentes-e.hu/adatvedelem/` | `https://rolkadb.github.io/koltsegveto-adatvedelem/` |
| Hozzáférés az alkalmazáshoz | play-listing.md → *Hozzáférés* | play-listing.md → *App content* tábla |
| Hirdetések | Nem | Nem |
| Tartalmi besorolás | → *Tartalmi besorolás (IARC)* | → tábla |
| Célközönség | **13+** (13 alattit ne!) | **18+** |
| Egészségügyi alkalmazás | Táplálkozás és testsúlykezelés | Nem |
| Pénzügyi funkciók | Nem nyújt | **„Nem nyújt pénzügyi funkciókat”** |
| Kormányzati alkalmazás | Nem | Nem |
| **Adatbiztonság** | **Gyűjt: Diagnosztika + Eszközazonosító** (ML Kit) – a táblázat a play-listing.md-ben | **Nem gyűjt, nem oszt meg** |
| Kategória, kapcsolattartás | Étel és ital; rolkadb.apps@gmail.com | Pénzügy; ugyanez az e-mail |

A Mentes adatbiztonsági válasza a legkényesebb: ha itt „nem gyűjt”-et
jelölnél, az ellentmondana az adatvédelmi tájékoztatónak, és a Play ezt
elutasíthatja.

---

## 3. Bolti adatlap (Fő bolti adatlap)

Minden a `store/` mappában van:

| Mező | Honnan |
|---|---|
| Rövid leírás, teljes leírás | play-listing.md, a szövegek kódblokkban, másolható |
| Alkalmazásikon | `store/play-icon-512.png` |
| Fejléckép | `store/play-feature-1024x500.png` |
| Telefonos képernyőképek | `store/screenshots/` – a sorrend a play-listing.md *Képanyag* részében (mindkét appnál 8 db) |

---

## 4. Zárt teszt sáv és az első kiadás

**Tesztelés → Zárt tesztelés → Sáv létrehozása** (az alapértelmezett
„Closed testing – Alpha” is jó):

1. **Országok:** Magyarország (a tesztelők külföldről is beléphetnek, ha kell,
   később bővíthető).
2. **Tesztelők:** Google-csoport → a csoport e-mail-címe
   (lásd `tesztelo-toborzas.md` 1. pont). Visszajelzési e-mail:
   rolkadb.apps@gmail.com.
3. **Új kiadás létrehozása** → a Play App Signingot fogadd el
   (*Use Google-generated key*) → AAB feltöltése (a 0. pontból).
4. **Kiadási megjegyzés:** play-listing.md → *Újdonságok*, `<hu-HU>` címkével.
5. **Ellenőrzés és kiadás** → elküldöd ellenőrzésre. Az első ellenőrzés
   1–7 nap is lehet; addig a tesztelők nem látják.

Ugyanez a Költségvetővel.

---

## 5. Ha a Play jóváhagyta a sávot

1. Mindkét appnál: Zárt tesztelés → **Tesztelők** fül alján a
   *Csatlakozás az interneten* link (`https://play.google.com/apps/testing/…`).
2. Ezt a két linket küldd el nekem: beírom a
   `mentes-szerver/site/teszteles/index.html` `PLAY-LINKEK:` helyére (és a
   `CSOPORT:` helyére a csoport linkjét, ha addig nem került be), és a
   jóváhagyásod után kiteszem a mentes-e.hu-ra.
3. Kiküldöd a belépési útmutatót (`tesztelo-toborzas.md` 3. pont). **Innen
   számít a 14 nap**, legalább 12 aktív tesztelővel.
4. Emlékeztetők és a 14 nap utáni éles hozzáférés-kérés:
   `tesztelo-toborzas.md` 4–7. pont.

---

## Mit csinálok én, mit csinálsz te

| Én | Te |
|---|---|
| AAB-k építése (A vagy B út) | Bejelentkezés, minden Play Console-kattintás és -beküldés |
| Kérdés esetén megmondom, melyik mezőbe mi kerül | A feltöltési kulcs letöltése (csak B úton) |
| A tesztelői oldal linkjeinek beírása és kitétele (jóváhagyás után) | A Google-csoport létrehozása, a tesztelők meghívása |
