import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, TextInput } from 'react-native';
import { Card, EmptyState, NavRow, Screen, Section } from '../ui/components';
import { colors, radius, spacing, typography, INPUT_HEIGHT } from '../ui/theme';
import {
  REFERENCE_COPYRIGHT_NOTICE,
  entriesInCategory,
  entryById,
  entryByLocator,
  referenceCategories,
  searchReference,
} from '../engine/reference/asnzs3000';
import { formatStandard } from '../engine/standards';
import type { RootStackScreenProps } from '../navigation/types';

const SUGGESTIONS = [
  'bathroom zones',
  'RCD',
  'voltage drop',
  'socket outlet height',
  'earthing',
  'IP rating',
  'consumer mains',
  'maximum demand',
  'switchboard',
];

export function ReferenceSearchScreen({ navigation }: RootStackScreenProps<'ReferenceSearch'>) {
  const [query, setQuery] = useState('');
  const hits = useMemo(() => searchReference(query), [query]);
  const categories = useMemo(() => referenceCategories(), []);

  return (
    <Screen>
      <View style={styles.searchBox}>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search clauses, tables and topics"
          placeholderTextColor={colors.textFaint}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
      </View>

      {query.trim().length === 0 ? (
        <>
          <Section title="Common searches">
            <View style={styles.chips}>
              {SUGGESTIONS.map((s) => (
                <Text key={s} style={styles.chip} onPress={() => setQuery(s)}>
                  {s}
                </Text>
              ))}
            </View>
          </Section>

          {categories.map((c) => (
            <Section key={c} title={c}>
              {entriesInCategory(c).map((e) => (
                <NavRow
                  key={e.id}
                  title={e.title}
                  subtitle={e.locator}
                  onPress={() => navigation.navigate('ReferenceEntry', { id: e.id })}
                />
              ))}
            </Section>
          ))}
        </>
      ) : hits.length === 0 ? (
        <EmptyState
          title="Nothing found"
          detail={`No entry matches "${query}". Try a clause number, or a plainer term like "RCD" or "earthing".`}
        />
      ) : (
        <Section title={`${hits.length} result${hits.length === 1 ? '' : 's'}`}>
          {hits.map((h) => (
            <NavRow
              key={h.entry.id}
              title={h.entry.title}
              subtitle={`${h.entry.locator} · ${h.entry.category}`}
              onPress={() => navigation.navigate('ReferenceEntry', { id: h.entry.id })}
            />
          ))}
        </Section>
      )}

      <Text style={styles.notice}>{REFERENCE_COPYRIGHT_NOTICE}</Text>
    </Screen>
  );
}

export function ReferenceEntryScreen({ route, navigation }: RootStackScreenProps<'ReferenceEntry'>) {
  const entry = entryById(route.params.id);

  if (!entry) {
    return (
      <Screen>
        <EmptyState title="Not found" detail="That reference entry no longer exists." />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.entryHeader}>
        <Text style={styles.entryLocator}>{entry.locator}</Text>
        <Text style={styles.entryTitle}>{entry.title}</Text>
        <Text style={styles.entryStandard}>{formatStandard(entry.standard)}</Text>
      </View>

      <Section title="In plain English">
        <Card>
          <Text style={styles.summary}>{entry.summary}</Text>
        </Card>
      </Section>

      {entry.numericValues?.length ? (
        <Section
          title="Commonly quoted figures"
          subtitle="Not reproduced from the Standard. Confirm each against your own copy."
        >
          <Card>
            {entry.numericValues.map((v, i) => (
              <View key={i} style={styles.valueRow}>
                <Text style={styles.valueLabel}>{v.label}</Text>
                <View style={styles.valueRight}>
                  <Text style={styles.valueText}>{v.value}</Text>
                  {v.verify ? <Text style={styles.verify}>verify</Text> : null}
                </View>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      {entry.seeAlso?.length ? (
        <Section title="See also">
          {entry.seeAlso.map((locator) => {
            const target = entryByLocator(locator);
            if (!target) return null;
            return (
              <NavRow
                key={locator}
                title={target.title}
                subtitle={target.locator}
                onPress={() => navigation.push('ReferenceEntry', { id: target.id })}
              />
            );
          })}
        </Section>
      ) : null}

      <Section title="Search terms">
        <Card>
          <Text style={styles.keywords}>{entry.keywords.join(' · ')}</Text>
        </Card>
      </Section>

      <Text style={styles.notice}>{REFERENCE_COPYRIGHT_NOTICE}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
  },
  searchInput: { height: INPUT_HEIGHT, color: colors.text, fontSize: 18 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    ...typography.body,
    color: colors.primary,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    overflow: 'hidden',
  },

  entryHeader: { marginBottom: spacing.xl },
  entryLocator: { ...typography.label, color: colors.primary, marginBottom: spacing.xs },
  entryTitle: { ...typography.title, color: colors.text, fontSize: 26, lineHeight: 32 },
  entryStandard: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },

  summary: { ...typography.body, color: colors.text, lineHeight: 25 },

  valueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  valueLabel: { ...typography.body, color: colors.textMuted, flex: 1, paddingRight: spacing.md },
  valueRight: { alignItems: 'flex-end' },
  valueText: { ...typography.bodyBold, color: colors.text },
  verify: { ...typography.caption, color: colors.warn, marginTop: 2 },

  keywords: { ...typography.caption, color: colors.textMuted, lineHeight: 22 },

  notice: {
    ...typography.caption,
    color: colors.textFaint,
    lineHeight: 19,
    fontStyle: 'italic',
    marginTop: spacing.lg,
  },
});
