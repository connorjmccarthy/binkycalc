/**
 * Shared UI primitives.
 *
 * These are dumb presentational components. All electrical logic lives in the
 * engine — nothing here computes anything.
 */

import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  INPUT_HEIGHT,
  TOUCH_TARGET,
  colors,
  radius,
  severityBackground,
  severityColor,
  spacing,
  typography,
} from './theme';
import type { CalcResult, Severity } from '../engine/types';
import { DESIGN_AID_DISCLAIMER, formatRef } from '../engine/standards';
import { bannerFor } from '../engine/dataQuality';

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export function Screen({ children }: { children?: React.ReactNode }) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.screenContent}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Section({
  title,
  subtitle,
  children,
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      {title ? <Text style={styles.sectionTitle}>{title}</Text> : null}
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

export function NumberField({
  label,
  value,
  onChange,
  unit,
  hint,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit?: string;
  hint?: string;
  placeholder?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          selectTextOnFocus
        />
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.input, styles.inputStandalone, multiline && styles.inputMultiline]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        multiline={multiline}
      />
    </View>
  );
}

export interface Option<T> {
  value: T;
  label: string;
  hint?: string;
}

/** Large tappable segmented control. Wraps to as many rows as it needs. */
export function OptionPicker<T extends string | number>({
  label,
  options,
  value,
  onChange,
  hint,
}: {
  label: string;
  options: ReadonlyArray<Option<T>>;
  value: T | undefined;
  onChange: (v: T) => void;
  hint?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.optionWrap}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              onPress={() => onChange(o.value)}
              style={({ pressed }) => [
                styles.option,
                selected && styles.optionSelected,
                pressed && styles.optionPressed,
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'danger' && styles.buttonDanger,
        pressed && styles.buttonPressed,
      ]}
      accessibilityRole="button"
    >
      <Text
        style={[styles.buttonText, variant === 'secondary' && styles.buttonTextSecondary]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function NavRow({
  title,
  subtitle,
  onPress,
  accessory,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  accessory?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.navRow, pressed && styles.navRowPressed]}
      accessibilityRole="button"
    >
      <View style={styles.navRowBody}>
        <Text style={styles.navRowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.navRowSubtitle}>{subtitle}</Text> : null}
      </View>
      <Text style={styles.navRowAccessory}>{accessory ?? '›'}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Result rendering
// ---------------------------------------------------------------------------

export function PassFailBadge({ pass, label }: { pass: boolean; label?: string }) {
  return (
    <View style={[styles.badge, pass ? styles.badgePass : styles.badgeFail]}>
      <Text style={[styles.badgeText, pass ? styles.badgeTextPass : styles.badgeTextFail]}>
        {label ?? (pass ? 'PASS' : 'FAIL')}
      </Text>
    </View>
  );
}

export function WarningCard({
  severity,
  title,
  detail,
  reference,
}: {
  severity: Severity;
  title: string;
  detail: string;
  reference?: string;
}) {
  const icon = severity === 'fail' ? '⚠' : severity === 'warning' ? '⚠' : 'ℹ';
  return (
    <View
      style={[
        styles.warningCard,
        { backgroundColor: severityBackground[severity], borderColor: severityColor[severity] },
      ]}
    >
      <Text style={[styles.warningTitle, { color: severityColor[severity] }]}>
        {icon}  {title}
      </Text>
      <Text style={styles.warningDetail}>{detail}</Text>
      {reference ? <Text style={styles.warningRef}>{reference}</Text> : null}
    </View>
  );
}

/** The blocking banner shown whenever a result relies on unverified data. */
export function DataQualityBanner({ status }: { status: CalcResult<unknown>['dataStatus'] }) {
  const banner = bannerFor(status);
  if (banner.severity === 'none') return null;
  const blocking = banner.severity === 'blocking';
  return (
    <View
      style={[
        styles.dataBanner,
        blocking ? styles.dataBannerBlocking : styles.dataBannerCaution,
      ]}
    >
      <Text style={[styles.dataBannerTitle, blocking && styles.dataBannerTitleBlocking]}>
        {blocking ? '⛔ ' : '⚠ '}
        {banner.title}
      </Text>
      <Text style={styles.dataBannerText}>{banner.message}</Text>
    </View>
  );
}

/**
 * Renders a complete engine result: the working, the warnings, the assumptions
 * and the citations. Every calculator screen uses this, which is what
 * guarantees no screen can show a bare answer (brief §9).
 */
export function ResultView<T>({
  result,
  headline,
}: {
  result: CalcResult<T>;
  headline?: React.ReactNode;
}) {
  if (!result.ok) {
    return (
      <Card>
        <Text style={styles.errorTitle}>Cannot calculate yet</Text>
        {result.errors.map((e, i) => (
          <Text key={i} style={styles.errorText}>
            •  {e}
          </Text>
        ))}
      </Card>
    );
  }

  const fails = result.warnings.filter((w) => w.severity === 'fail');
  const others = result.warnings.filter((w) => w.severity !== 'fail');

  return (
    <View>
      <DataQualityBanner status={result.dataStatus} />

      {headline}

      {/* Failures first — they are the reason the electrician is here. */}
      {fails.map((w, i) => (
        <WarningCard
          key={`f${i}`}
          severity={w.severity}
          title={w.title}
          detail={w.detail}
          reference={w.ref ? formatRef(w.ref) : undefined}
        />
      ))}

      <Section title="Working">
        <Card>
          {result.steps.map((s, i) => (
            <View key={i} style={[styles.step, i > 0 && styles.stepDivided]}>
              <View style={styles.stepHeader}>
                <Text style={styles.stepLabel}>{s.label}</Text>
                {s.value ? <Text style={styles.stepValue}>{s.value}</Text> : null}
              </View>
              {s.expression ? <Text style={styles.stepExpression}>{s.expression}</Text> : null}
              {s.note ? <Text style={styles.stepNote}>{s.note}</Text> : null}
            </View>
          ))}
        </Card>
      </Section>

      {others.length > 0 ? (
        <Section title="Check these">
          {others.map((w, i) => (
            <WarningCard
              key={`w${i}`}
              severity={w.severity}
              title={w.title}
              detail={w.detail}
              reference={w.ref ? formatRef(w.ref) : undefined}
            />
          ))}
        </Section>
      ) : null}

      {result.assumptions.length > 0 ? (
        <Section title="Assumptions made">
          <Card>
            {result.assumptions.map((a, i) => (
              <Text key={i} style={styles.assumption}>
                •  {a}
              </Text>
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title="References">
        <Card>
          {result.references.map((r, i) => (
            <Text key={i} style={styles.reference}>
              {formatRef(r)}
              {r.note ? <Text style={styles.referenceNote}>{`  — ${r.note}`}</Text> : null}
            </Text>
          ))}
        </Card>
      </Section>

      <Text style={styles.disclaimer}>{DESIGN_AID_DISCLAIMER}</Text>
    </View>
  );
}

/** Big headline number at the top of a result. */
export function Headline({
  label,
  value,
  sub,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'pass' | 'fail';
}) {
  return (
    <View
      style={[
        styles.headline,
        tone === 'pass' && styles.headlinePass,
        tone === 'fail' && styles.headlineFail,
      ]}
    >
      <Text style={styles.headlineLabel}>{label}</Text>
      <Text style={styles.headlineValue}>{value}</Text>
      {sub ? <Text style={styles.headlineSub}>{sub}</Text> : null}
    </View>
  );
}

export function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <Card>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDetail}>{detail}</Text>
    </Card>
  );
}

// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  screenContent: { padding: spacing.lg, paddingBottom: spacing.xxl * 2 },

  section: { marginBottom: spacing.xl },
  sectionTitle: {
    ...typography.label,
    color: colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
  },
  sectionSubtitle: {
    ...typography.caption,
    color: colors.textFaint,
    marginBottom: spacing.sm,
  },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },

  field: { marginBottom: spacing.lg },
  fieldLabel: { ...typography.label, color: colors.textMuted, marginBottom: spacing.sm },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
  input: {
    flex: 1,
    height: INPUT_HEIGHT,
    color: colors.text,
    fontSize: 22,
    fontWeight: '600',
  },
  inputStandalone: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    fontSize: 18,
  },
  inputMultiline: { height: 120, textAlignVertical: 'top', paddingTop: spacing.md },
  unit: { ...typography.bodyBold, color: colors.textMuted, marginLeft: spacing.sm },
  hint: { ...typography.caption, color: colors.textFaint, marginTop: spacing.xs },

  optionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  optionSelected: { backgroundColor: colors.primaryDim, borderColor: colors.primary },
  optionPressed: { opacity: 0.7 },
  optionText: { ...typography.body, color: colors.textMuted },
  optionTextSelected: { color: colors.text, fontWeight: '700' },

  button: {
    minHeight: TOUCH_TARGET,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
  },
  buttonSecondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border },
  buttonDanger: { backgroundColor: colors.fail },
  buttonPressed: { opacity: 0.75 },
  buttonText: { ...typography.bodyBold, color: '#FFFFFF', fontSize: 17 },
  buttonTextSecondary: { color: colors.textMuted },

  navRow: {
    minHeight: TOUCH_TARGET + 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
  },
  navRowPressed: { backgroundColor: colors.surfaceRaised },
  navRowBody: { flex: 1 },
  navRowTitle: { ...typography.bodyBold, color: colors.text, fontSize: 17 },
  navRowSubtitle: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  navRowAccessory: { ...typography.title, color: colors.textFaint },

  badge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    alignSelf: 'flex-start',
  },
  badgePass: { backgroundColor: colors.passDim },
  badgeFail: { backgroundColor: colors.failDim },
  badgeText: { ...typography.label, fontSize: 13 },
  badgeTextPass: { color: colors.pass },
  badgeTextFail: { color: colors.fail },

  warningCard: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  warningTitle: { ...typography.bodyBold, marginBottom: spacing.xs },
  warningDetail: { ...typography.body, color: colors.text, lineHeight: 22 },
  warningRef: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm },

  dataBanner: {
    borderRadius: radius.md,
    borderWidth: 2,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  dataBannerBlocking: { backgroundColor: colors.failDim, borderColor: colors.danger },
  dataBannerCaution: { backgroundColor: colors.warnDim, borderColor: colors.warn },
  dataBannerTitle: { ...typography.bodyBold, color: colors.warn, marginBottom: spacing.xs },
  dataBannerTitleBlocking: { color: colors.fail },
  dataBannerText: { ...typography.caption, color: colors.text, lineHeight: 20 },

  headline: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    alignItems: 'center',
  },
  headlinePass: { borderColor: colors.pass, backgroundColor: colors.passDim },
  headlineFail: { borderColor: colors.fail, backgroundColor: colors.failDim },
  headlineLabel: { ...typography.label, color: colors.textMuted, textTransform: 'uppercase' },
  headlineValue: { ...typography.display, color: colors.text, marginTop: spacing.xs },
  headlineSub: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs },

  step: { paddingVertical: spacing.md },
  stepDivided: { borderTopWidth: 1, borderTopColor: colors.border },
  stepHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  stepLabel: { ...typography.body, color: colors.textMuted, flex: 1, paddingRight: spacing.md },
  stepValue: { ...typography.bodyBold, color: colors.text, ...typography.mono },
  stepExpression: { ...typography.caption, color: colors.textFaint, marginTop: spacing.xs },
  stepNote: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.sm,
    lineHeight: 19,
    fontStyle: 'italic',
  },

  assumption: { ...typography.caption, color: colors.textMuted, lineHeight: 20, marginBottom: spacing.xs },
  reference: { ...typography.caption, color: colors.text, marginBottom: spacing.xs },
  referenceNote: { color: colors.textFaint },

  disclaimer: {
    ...typography.caption,
    color: colors.textFaint,
    lineHeight: 19,
    fontStyle: 'italic',
    marginTop: spacing.sm,
  },

  errorTitle: { ...typography.bodyBold, color: colors.warn, marginBottom: spacing.sm },
  errorText: { ...typography.body, color: colors.text, marginBottom: spacing.xs, lineHeight: 22 },

  emptyTitle: { ...typography.heading, color: colors.text, marginBottom: spacing.xs },
  emptyDetail: { ...typography.body, color: colors.textMuted, lineHeight: 22 },
});

export { styles as uiStyles };
