# Ellenőrzőlista a kölcsöntelefonhoz

Egy alkalom, kb. 30 perc, egy boltban vagy otthon a kamra mellett. Három dolog
történik: a Play-fiók eszközigazolása, a két app kipróbálása valódi telefonon,
végül takarítás, hogy a telefon úgy kerüljön vissza, ahogy kaptad.

A telefon nem a tiéd, ezért **előre szólj a tulajdonosnak**, hogy egy
Play Console appot és két tesztappot telepítesz rá, és a végén mindent
leszedsz.

---

## 0. Előtte, otthon a gépen

- [ ] **Friss tesztcsomagok (APK) a telefonos nap előtt**, legalább egy
      nappal korábban, mert az EAS-build sorban állással fél óra is lehet.
      A `D:\Android\letoltes` mappában lévő APK-k (`mentes-preview-7.apk`,
      `koltsegveto-preview.apk`) régiek: a Mentesből hiányoznak a szótár-
      javítások, a Költségvetőből a kategóriakeret, a keresés, az éves nézet,
      a táblázatos mentés és az alkalmazászár. Új nevük:
      `mentes-preview-8.apk`, `koltsegveto-preview-4.apk`.
- [ ] A két APK feltöltve a saját Google Drive-odra, vagy átmásolva egy
      pendrive-ra / USB-kábellel, hogy a telefonon el tudd érni.
- [ ] A Play Console-ban (gépen) látod, hogy az eszközigazolás még vár rád.
- [ ] Kéznél van 5-6 termék, lásd a 2. pont listáját.

---

## 1. Play-fiók eszközigazolás (kb. 5 perc)

1. A telefonon a Play Áruházból telepítsd a **Google Play Console** appot.
2. Jelentkezz be benne **a fejlesztői Google-fiókoddal**.
   - Ha a telefon a Google-fiók hozzáadását kéri, az a telefonra is felveszi
     a fiókodat. Ezt a végén le kell venni (lásd 4. pont).
3. Az app felajánlja az eszközigazolást, kövesd. Ez kb. egy perc. A telefon
   nem lehet rootolt, és Android 10 vagy újabb kell.
4. Ellenőrizd a gépen a Play Console-ban: az „Android-eszköz” lépésnél pipa
   van.

A telefonszám-igazolás külön lépés, az a te számodra jön SMS-ben, nem ehhez a
telefonhoz kötődik. Azt otthon is meg tudod csinálni.

---

## 2. Mentes (kb. 15 perc)

**Telepítés:** nyisd meg az APK-t a telefonon. Az Android megkérdezi, hogy
engedélyezed-e az ismeretlen forrásból való telepítést a Fájlok / Drive
appnak: engedélyezd. A végén ezt visszavonjuk.

**Szűrők beállítása**
- [ ] Szűrők fül: a Glutén és a Laktóz alapból be van kapcsolva.
- [ ] Kapcsold be a **Tejfehérje** szűrőt is. Látszik a magyarázó szöveg?

**Vonalkód-beolvasás valódi kamerával**

| Termék | Mit várunk |
|---|---|
| Laktózmentes tej (pl. 5998200450402) | Laktóz: zöld, Tejfehérje: **piros** |
| Fehér kenyér vagy kifli | Glutén: piros |
| Rizs, száraztészta vagy csipsz, „nyomokban tartalmazhat” felirattal | Sárga, „Nyomokban tartalmazhatja” |
| Natúr zabital vagy kókuszital | Laktóz és Tejfehérje: zöld, Glutén: sárga (zab) |
| Importált termék, idegen nyelvű összetevőkkel | Megjelenik a gépi fordítás jelzése |
| Görög vagy cirill betűs lista: írd be kézzel a 7622201126131 kódot (Merenda, görög összetevők) | Pár másodpercig „fordítás folyamatban” sor látszik, és a rezgés **csak utána** jön; a fordításban a tej és a „nyomokban” búza is ott van |

- [ ] Gyorsan felismeri a vonalkódot? Gyenge fénynél is?
- [ ] Ívelt csomagoláson (üveg, flakon) is megy?

**Összetevőlista fényképezése (OCR)**

Ezt az emulátoron nem tudtuk kipróbálni, ez a legfontosabb rész.
- [ ] Egy beolvasott terméknél: „Összetevők beírása” → „📷 Összetevőlista
      fényképezése”.
- [ ] Ha a gomb meg sem jelenik, vagy hibát ír: a szövegfelismerő modul
      (`@react-native-ml-kit/text-recognition`) nem fut az új React
      Native-architektúrán. Az `expo-doctor` szerint ez a modul hivatalosan
      nincs rajta tesztelve, ezért ez a pont a legfontosabb.
- [ ] Fotózz le egy apró betűs, ívelt csomagolású összetevőlistát.
- [ ] Mennyire pontos a felismert szöveg? Az allergének (félkövér betűk)
      bekerültek?
- [ ] Az ítélet a beírt összetevők alapján frissül?
- [ ] Megy repülő üzemmódban is? Az eszközön futó felismerésnek internet
      nélkül is működnie kell.

**Egyéb**
- [ ] Hangos visszajelzés: Szűrők → kapcsold be, olvass be egy terméket.
- [ ] Mentés mappába: Szűrők alja → válaszd a **Documents** mappát → sikerül?
- [ ] Repülő üzemmódban egy új vonalkód: érthető hibaüzenetet ad, nem fagy le?

---

## 3. Költségvető (kb. 5 perc)

- [ ] Telepítés ugyanúgy, mint a Mentesnél.
- [ ] Vegyél fel egy kiadást és egy bevételt.
- [ ] Statisztika fül: megjelenik a diagram? Az **Éves** nézet is?
- [ ] Tételek fül: keress rá egy megjegyzésre vagy összegre.
- [ ] Profil → havi keret, kategóriánkénti keret és színvilág.
- [ ] Mentés mappába → Documents.
- [ ] Profil → Táblázat (Excel) → **Táblázat mentése mappába** → Documents.
      Megnyitva (pl. Google Táblázatok) jók az ékezetek és az oszlopok?
- [ ] Profil → **Alkalmazászár** bekapcsolása: kéri az ujjlenyomatot / PIN-t?
      Tedd az appot egy percre a háttérbe: visszatéréskor újra kéri?
      A legutóbbi appok között üres a képe?
- [ ] Gördülékeny? Nem lóg ki semmi a kijelzőről, nem takarja ki a
      billentyűzet a mezőt?

---

## 4. Takarítás (kb. 5 perc), mielőtt visszaadod

- [ ] Töröld a két appot (Mentes, Költségvető).
- [ ] Töröld a mentésfájlokat a Documents mappából
      (`mentes-…json`, `koltsegveto-mentes-…json`, `koltsegveto-tetelek-…csv`).
- [ ] Töröld a két APK-t a Letöltések mappából.
- [ ] Beállítások → Alkalmazások → Speciális hozzáférés → Ismeretlen appok
      telepítése: vond vissza a Fájlok / Drive appnál.
- [ ] Töröld a Google Play Console appot.
- [ ] Ha a fiókod felkerült a telefonra: Beállítások → Fiókok → a te
      Google-fiókod → Fiók eltávolítása. **Ezt ne hagyd ki**, különben a
      telefon tulajdonosa hozzáfér a Gmailedhez és a Play Console-hoz.

---

## Jegyzet a hibákhoz

Ha valami furcsa, írd fel: melyik app, mit csináltál, mi történt, és a
Mentesnél a termék vonalkódját. Egy képernyőkép (bekapcsoló + hangerő le) sokat
segít. Ezt utána közösen javítjuk, még mielőtt a tesztelők elé kerül.

| App | Vonalkód / képernyő | Mi történt |
|---|---|---|
| | | |
