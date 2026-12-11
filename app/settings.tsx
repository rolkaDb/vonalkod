import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Card } from '../components/Card';
import { Disclaimer } from '../components/Disclaimer';
import { PrimaryButton } from '../components/PrimaryButton';
import { BackupError, pickBackup, saveBackupToFolder, shareBackup } from '../lib/backup';
import { describeBackup } from '../lib/backup-format';
import { CUSTOM_MAX_WORDS } from '../lib/custom';
import { CUSTOM_LABEL, DIET_LABEL, DietGroup } from '../lib/keywords';
import { useLibrary } from '../lib/library';
import { useProfile } from '../lib/profile';
import { colors, fonts, radius, spacing, verdictStyles } from '../lib/theme';
import { findPerson } from '../lib/people';
import { DIET_KEYS, DietKey, MAX_PEOPLE, PERSON_NAME_MAX } from '../lib/types';

const GROUPS: { key: DietGroup; title: string; note: string }[] = [
  {
    key: 'common',
    title: 'A leggyakoribbak',
    note: 'A glutén és a laktóz alapból be van kapcsolva.',
  },
  {
    key: 'allergen',
    title: 'További allergének',
    note: 'Az EU-ban kötelezően jelölt allergének. Kapcsold be, ami rád vonatkozik.',
  },
  {
    key: 'preference',
    title: 'Étrendi preferencia',
    note: 'Ezeket nem szótárból számoljuk, hanem az OpenFoodFacts saját besorolásából.',
  },
  {
    key: 'additive',
    title: 'Adalékanyagok',
    note:
      'Nem „káros” lista: amire az EU külön jelölést ír elő, vagy amit sokan tudatosan ' +
      'kerülnek. Egyéb E-számot a saját listádra vehetsz fel.',
  },
];

export default function SettingsScreen() {
  const { profile, toggleDiet, toggleStrict, toggleSpeak } = useProfile();
  // Akit éppen szerkesztünk. Törlés után (vagy ha nincs ilyen) az első személy.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const person = findPerson(profile, selectedId);
  const many = profile.people.length > 1;
  const owner = many ? ` – ${person.name}` : '';
  const activeCount = DIET_KEYS.filter((diet) => person.diets[diet]).length;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      // Nélküle nyitott billentyűzetnél a „Hozzáadás" első koppintása csak a
      // billentyűzetet zárja be, és a szó nem kerül fel.
      keyboardShouldPersistTaps="handled"
    >
      <StatusBar style="dark" />

      <PeopleSection selectedId={person.id} onSelect={setSelectedId} />

      <Text style={styles.lead}>
        {many ? `${person.name} szűrői. ` : ''}
        Csak a bekapcsolt szűrőkre figyelmeztetünk, így nem kapsz fölösleges riasztást.
        {activeCount === 0 ? ' Jelenleg egy sincs bekapcsolva.' : ''}
      </Text>

      {GROUPS.map((group) => {
        const diets = DIET_KEYS.filter((diet) => DIET_LABEL[diet].group === group.key);
        const note =
          group.key === 'common' && many
            ? 'Új személynél egy sincs bekapcsolva – válaszd ki, ami rá vonatkozik.'
            : group.note;
        return (
          <View key={group.key} style={styles.group}>
            <Text style={styles.groupTitle}>
              {group.title}
              {owner}
            </Text>
            <Text style={styles.groupNote}>{note}</Text>

            <Card style={styles.card}>
              {diets.map((diet, index) => (
                <View key={diet}>
                  {index > 0 && <View style={styles.divider} />}
                  <DietRow
                    diet={diet}
                    value={person.diets[diet]}
                    onToggle={() => toggleDiet(person.id, diet)}
                  />
                </View>
              ))}
            </Card>
          </View>
        );
      })}

      <CustomSection personId={person.id} custom={person.custom} owner={owner} />

      <View style={styles.group}>
        <Text style={styles.groupTitle}>Szigorúság{owner}</Text>
        <Card style={styles.card}>
          <OptionRow
            emoji="⛔"
            title="Szigorú mód"
            note={
              'A „nyomokban tartalmazhatja” is tiltásnak számít. ' +
              'Cöliákiánál és súlyos allergiánál ez a helyes beállítás.'
            }
            value={person.strict}
            onToggle={() => toggleStrict(person.id)}
          />
        </Card>
      </View>

      <View style={styles.group}>
        <Text style={styles.groupTitle}>Hogyan jelezzen</Text>
        <Text style={styles.groupNote}>
          A rezgés mindig működik, és ítéletenként más – tiltásnál kettős, erős.
          {many ? ' Ez a telefon beállítása, mindenkire érvényes.' : ''}
        </Text>

        <Card style={styles.card}>
          <OptionRow
            emoji="🔊"
            title="Hangos visszajelzés"
            note="Kimondja az ítéletet, hogy ne kelljen a képernyőre nézned. Boltban nem mindenki akarja, ezért alapból ki van kapcsolva."
            value={profile.speak}
            onToggle={toggleSpeak}
          />
        </Card>
      </View>

      <BackupSection />

      <Disclaimer />
    </ScrollView>
  );
}

/**
 * Személyek: kinek a szűrőit szerkesztjük, és kire figyeljünk a beolvasásnál.
 * Egyetlen személynél csak a „Személy hozzáadása" sor látszik – aki nem
 * használja, annak a képernyő olyan, mint a profilok előtt.
 */
function PeopleSection({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string | null) => void;
}) {
  const { profile, addPerson, renamePerson, removePerson, toggleActive } = useProfile();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const many = profile.people.length > 1;
  const person = findPerson(profile, selectedId);
  const full = profile.people.length >= MAX_PEOPLE;

  const add = () => {
    const result = addPerson(draft);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setError(null);
    setDraft('');
    onSelect(result.id);
  };

  const remove = () =>
    Alert.alert(
      'Személy törlése',
      `${person.name} szűrői és saját listája törlődik. Az előzmények megmaradnak.`,
      [
        { text: 'Mégsem', style: 'cancel' },
        {
          text: 'Törlés',
          style: 'destructive',
          onPress: () => {
            removePerson(person.id);
            onSelect(null);
          },
        },
      ],
    );

  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>Kire figyeljünk?</Text>
      <Text style={styles.groupNote}>
        {many
          ? 'Mindenkinek saját szűrői vannak, és egy beolvasás mindenkiről dönt, akit figyelünk. Koppints egy névre a szűrői szerkesztéséhez.'
          : 'Ha a családban másnak más kell (pl. a gyereknek tejfehérje), vegyél fel új személyt: egy beolvasás mindenkiről dönt.'}
      </Text>

      {many && (
        <View style={styles.chips}>
          {profile.people.map((item) => {
            const selected = item.id === person.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => onSelect(item.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={`${item.name}${item.active ? '' : ', most nem figyeljük'}`}
                style={({ pressed }) => [
                  styles.personChip,
                  selected && styles.personChipSelected,
                  !item.active && styles.personChipPaused,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.personChipText, selected && styles.personChipTextSelected]}>
                  {item.active ? '' : '⏸ '}
                  {item.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <Card style={styles.card}>
        {many && (
          <>
            <PersonName key={person.id} personId={person.id} name={person.name} onRename={renamePerson} />
            <View style={styles.divider} />
            <OptionRow
              emoji="👀"
              title="Figyeljünk rá"
              note={
                person.active
                  ? 'A beolvasásnál az ő szűrői is számítanak.'
                  : 'Most kimarad – pl. ha ma nem neki vásárolsz. A beállításai megmaradnak.'
              }
              value={person.active}
              onToggle={() => toggleActive(person.id)}
            />
            <View style={styles.divider} />
          </>
        )}

        {full ? (
          <Text style={styles.rowNote}>Legfeljebb {MAX_PEOPLE} személy lehet.</Text>
        ) : (
          <View style={styles.addRow}>
            <TextInput
              value={draft}
              onChangeText={(text) => {
                setDraft(text);
                if (error) setError(null);
              }}
              onSubmitEditing={add}
              placeholder="Új személy neve"
              placeholderTextColor={colors.muted}
              style={styles.input}
              maxLength={PERSON_NAME_MAX}
              returnKeyType="done"
              accessibilityLabel="Új személy neve"
            />
            <Pressable
              onPress={add}
              accessibilityRole="button"
              accessibilityLabel="Személy hozzáadása"
              style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
            >
              <Text style={styles.addButtonText}>Hozzáadás</Text>
            </Pressable>
          </View>
        )}
        {error && <Text style={styles.error}>{error}</Text>}

        {many && (
          <Pressable
            onPress={remove}
            accessibilityRole="button"
            accessibilityLabel={`${person.name} törlése`}
            style={({ pressed }) => [styles.removeLink, pressed && styles.pressed]}
          >
            <Text style={styles.removeText}>{person.name} törlése</Text>
          </Pressable>
        )}
      </Card>
    </View>
  );
}

/** A kiválasztott személy neve – szerkeszthető, a billentyűzet bezárásakor ment. */
function PersonName({
  personId,
  name,
  onRename,
}: {
  personId: string;
  name: string;
  onRename: (personId: string, name: string) => string | null;
}) {
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState<string | null>(null);

  const commit = () => {
    if (draft.trim() === name) return;
    const message = onRename(personId, draft);
    setError(message);
    if (message !== null) setDraft(name);
  };

  return (
    <View style={styles.nameBlock}>
      <Text style={styles.rowNote}>Név</Text>
      <TextInput
        value={draft}
        onChangeText={(text) => {
          setDraft(text);
          if (error) setError(null);
        }}
        onEndEditing={commit}
        onSubmitEditing={commit}
        style={styles.input}
        maxLength={PERSON_NAME_MAX}
        returnKeyType="done"
        accessibilityLabel="A személy neve"
      />
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

/**
 * Saját kerülendő szavak: amit a beépített szűrők nem fednek le.
 * A lista a személy része, így a mentésfájlba is bekerül.
 */
function CustomSection({
  personId,
  custom,
  owner,
}: {
  personId: string;
  custom: string[];
  owner: string;
}) {
  const { addCustom, removeCustom } = useProfile();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    const message = addCustom(personId, draft);
    setError(message);
    if (message === null) setDraft('');
  };

  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>Saját kerülendők{owner}</Text>
      <Text style={styles.groupNote}>
        Amit a fenti szűrők nem fednek le: pl. pálmaolaj, aszpartám, méz, kivi. Az összetett
        szavakat is megtaláljuk – az „olaj” a „pálmaolajat” is. A szót úgy keressük, ahogy
        beírtad: idegen nyelvű összetevőkhöz az idegen nevét is vedd fel (pl. „palm”). E-számot is
        felvehetsz (pl. E415): azt bármilyen írásmóddal és az ismert nevén is megtaláljuk.
      </Text>

      <Card style={styles.card}>
        <View style={styles.addRow}>
          <TextInput
            value={draft}
            onChangeText={(text) => {
              setDraft(text);
              if (error) setError(null);
            }}
            onSubmitEditing={add}
            placeholder="Új szó"
            placeholderTextColor={colors.muted}
            style={styles.input}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="done"
            // Enter után nyitva marad, így több szó gyorsan egymás után felvehető.
            blurOnSubmit={false}
            accessibilityLabel="Saját kerülendő szó"
          />
          <Pressable
            onPress={add}
            accessibilityRole="button"
            accessibilityLabel="Szó hozzáadása"
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
          >
            <Text style={styles.addButtonText}>Hozzáadás</Text>
          </Pressable>
        </View>
        {error && <Text style={styles.error}>{error}</Text>}

        {custom.length === 0 ? (
          <Text style={styles.rowNote}>Még nincs saját szavad.</Text>
        ) : (
          <View style={styles.chips}>
            {custom.map((word) => (
              <Pressable
                key={word}
                onPress={() => removeCustom(personId, word)}
                accessibilityRole="button"
                accessibilityLabel={`${word} törlése a listáról`}
                style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              >
                <Text style={styles.chipText}>
                  {word}  <Text style={styles.chipRemove}>✕</Text>
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        {custom.length > 0 && (
          <Text style={styles.rowNote}>
            {CUSTOM_LABEL.emoji} {custom.length}/{CUSTOM_MAX_WORDS} szó. Törléshez koppints
            rá.
          </Text>
        )}
      </Card>
    </View>
  );
}

/**
 * Mentés fájlba és visszatöltés – fiók helyett.
 *
 * A visszatöltés **felülír**, nem összefésül: így pontosan az lesz az appban,
 * ami a fájlban van, és nem kell kitalálni, két jegyzet közül melyik nyer.
 * Ezért előtte megmutatjuk, mi van a fájlban, és rákérdezünk.
 */
function BackupSection() {
  const { profile, replaceProfile } = useProfile();
  const { history, notes, favorites, replaceLibrary } = useLibrary();
  const [busy, setBusy] = useState(false);

  const fail = (error: unknown) =>
    Alert.alert(
      'Nem sikerült',
      error instanceof BackupError ? error.message : 'Váratlan hiba történt. Próbáld újra.',
    );

  const data = { profile, history, notes, favorites };

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const name = await saveBackupToFolder(data);
      if (name !== null) Alert.alert('Elmentve', `A mentés neve: ${name}`);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await shareBackup(data);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const data = await pickBackup();
      if (data === null) return;
      Alert.alert(
        'Visszatöltés',
        `A mentésben: ${describeBackup(data)}, és az étrend-beállításaid.

` +
          'Ez a jelenlegi beállításaid, előzményeid, kedvenceid és jegyzeteid helyére kerül.',
        [
          { text: 'Mégsem', style: 'cancel' },
          {
            text: 'Visszatöltés',
            style: 'destructive',
            onPress: () => {
              replaceProfile(data.profile);
              replaceLibrary(data);
              Alert.alert('Kész', 'A mentés visszatöltve.');
            },
          },
        ],
      );
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>Mentés</Text>
      <Text style={styles.groupNote}>
        Fiók nincs, minden a telefonodon van. Új telefonra vagy újratelepítés előtt mentsd el
        egy fájlba: egy mappába a telefonon (pl. Documents), vagy küldd el magadnak (Drive,
        e-mail). Az app maga sehova nem tölti fel.
      </Text>
      <View style={styles.buttons}>
        <PrimaryButton label="Mentés mappába" onPress={save} />
        <PrimaryButton label="Küldés (Drive, e-mail…)" variant="outline" onPress={share} />
        <PrimaryButton label="Visszatöltés fájlból" variant="outline" onPress={restore} />
      </View>
    </View>
  );
}

function OptionRow({
  emoji,
  title,
  note,
  value,
  onToggle,
}: {
  emoji: string;
  title: string;
  note: string;
  value: boolean;
  onToggle: () => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.emojiBubble}>
        <Text style={styles.emoji}>{emoji}</Text>
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowNote}>{note}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ true: colors.accent, false: colors.border }}
        accessibilityLabel={title}
      />
    </View>
  );
}

function DietRow({
  diet,
  value,
  onToggle,
}: {
  diet: DietKey;
  value: boolean;
  onToggle: () => void;
}) {
  const label = DIET_LABEL[diet];
  return (
    <View style={styles.row}>
      <View style={styles.emojiBubble}>
        <Text style={styles.emoji}>{label.emoji}</Text>
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{label.name}</Text>
        <Text style={styles.rowNote}>{label.hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ true: colors.accent, false: colors.border }}
        accessibilityLabel={`${label.name} szűrő`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  lead: { fontSize: 15, lineHeight: 22, color: colors.muted },
  group: { gap: spacing.sm },
  groupTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
  groupNote: { fontSize: 13, lineHeight: 19, color: colors.muted, marginBottom: spacing.xs },
  card: { gap: spacing.md },
  buttons: { gap: spacing.sm },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  emojiBubble: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.bgDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 19 },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fonts.displayMedium, fontSize: 18, color: colors.text },
  rowNote: { fontSize: 13, lineHeight: 18, color: colors.muted },
  addRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    fontSize: 15,
    color: colors.text,
  },
  addButton: {
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  addButtonText: { color: colors.onDark, fontSize: 15, fontWeight: '600' },
  error: { fontSize: 13, color: verdictStyles.unsafe.fg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.bgDeep,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  chipText: { fontSize: 14, color: colors.text },
  chipRemove: { fontSize: 13, color: colors.muted },
  pressed: { opacity: 0.6 },
  personChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
  },
  personChipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  personChipPaused: { borderStyle: 'dashed' },
  personChipText: { fontSize: 15, color: colors.text, fontWeight: '600' },
  personChipTextSelected: { color: colors.onDark },
  nameBlock: { gap: spacing.xs },
  removeLink: { alignSelf: 'flex-start', paddingVertical: spacing.xs },
  removeText: { fontSize: 14, color: verdictStyles.unsafe.fg, fontWeight: '600' },
});
