import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PersonResult } from '../lib/diet';
import { colors, fonts, radius, spacing, verdictStyles } from '../lib/theme';
import { Card } from './Card';
import { FindingRow } from './FindingRow';

/**
 * Az ítélet részletei. Egy személynél pontosan az, ami a profilok előtt volt:
 * egy kártya a szűrők soraival. Több személynél mindenki saját kártyát kap,
 * a nevével és a saját ítéletével.
 */
export function PeopleResults({ results }: { results: PersonResult[] }) {
  if (results.length === 1) {
    const [only] = results;
    if (only.findings.length === 0) return null;
    return (
      <Card style={styles.card}>
        <Findings result={only} />
      </Card>
    );
  }

  return (
    <>
      {results.map((result) => {
        const style = verdictStyles[result.overall];
        const empty = result.findings.length === 0;
        return (
          <Card key={result.person.id} style={styles.card}>
            <View style={styles.header}>
              <Text style={styles.name} numberOfLines={1}>
                {result.person.name}
              </Text>
              {!empty && (
                <View style={[styles.pill, { backgroundColor: style.bg, borderColor: style.border }]}>
                  <Text style={[styles.pillText, { color: style.fg }]}>{style.title}</Text>
                </View>
              )}
            </View>
            {empty ? (
              <Text style={styles.empty}>Nincs bekapcsolt szűrője.</Text>
            ) : (
              <Findings result={result} />
            )}
          </Card>
        );
      })}
    </>
  );
}

function Findings({ result }: { result: PersonResult }) {
  return (
    <>
      {result.findings.map((finding, index) => (
        <View key={finding.diet}>
          {index > 0 && <View style={styles.divider} />}
          <FindingRow finding={finding} />
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  name: { fontFamily: fonts.display, fontSize: 20, color: colors.text, flexShrink: 1 },
  pill: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
  },
  pillText: { fontSize: 12, fontWeight: '600' },
  empty: { fontSize: 14, color: colors.muted },
});
