/**
 * Maximum demand (brief §2).
 *
 * Interprets the declarative diversity rules in data/maxDemand.ts. No demand
 * factor is hard-coded here — this file only knows how to *apply* a rule, which
 * is what makes the rule table independently verifiable.
 */

import type { CalcResult, PhaseConfig } from '../types';
import { builder } from '../result';
import { AS_NZS_3000_2018, ref } from '../standards';
import {
  AMPS_PER_DWELLING,
  MAX_DEMAND_RULES,
  PER_DWELLING_TABLE,
  type DemandRule,
  type InstallationType,
  type LoadGroup,
  loadGroupById,
} from '../data/maxDemand';
import { NOMINAL_VOLTAGES } from '../data/protection';
import { SQRT3, amps, interpolate, isNonNegative, isPositive, kilowatts, round, watts } from '../units';

export interface DemandEntry {
  /** Load group id, e.g. "A", "B", "C". */
  groupId: string;
  /**
   * Quantity in the group's own unit: number of points, connected watts, or
   * connected amps.
   */
  quantity: number;
  /**
   * For 'largest-plus' rules: the rating of the single largest appliance in the
   * group, in the same unit as `quantity`. Required for those rules — the
   * engine will not guess (brief §14).
   */
  largestItem?: number;
  /** Optional user label, e.g. "Kitchen GPOs". */
  label?: string;
}

export interface MaximumDemandInput {
  installationType: InstallationType;
  phase: PhaseConfig;
  /** Nominal supply voltage. Defaults to 230 V (1φ) or 400 V (3φ). */
  voltage?: number;
  entries: DemandEntry[];
  /** Number of dwellings, for multiple-domestic installations. */
  dwellings?: number;
  /** Assumed power factor for converting watts to amps. Defaults to 1.0. */
  powerFactor?: number;
}

export interface DemandLine {
  groupId: string;
  groupName: string;
  label: string;
  unit: string;
  quantity: number;
  /** Connected load expressed in amps. */
  connectedAmps: number;
  /** Demand after diversity, amps. */
  demandAmps: number;
  /** Plain-English description of the diversity rule applied. */
  ruleDescription: string;
  /** demandAmps ÷ connectedAmps, or 1 when connected is zero. */
  diversityFactor: number;
}

export interface MaximumDemandOutput {
  lines: DemandLine[];
  /** Total connected load before diversity, amps. */
  totalConnectedAmps: number;
  /** Total maximum demand after diversity, amps. */
  maximumDemandAmps: number;
  /** Maximum demand expressed as apparent power, kVA. */
  maximumDemandKva: number;
  /** Overall diversity factor across the installation. */
  overallDiversity: number;
  /** Per-phase current for a balanced three-phase installation, amps. */
  perPhaseAmps: number;
  voltage: number;
  /** Recommended consumer mains device rating, amps. */
  suggestedMainsRating?: number;
}

/** Converts a group quantity into connected amperes. */
function toConnectedAmps(
  group: LoadGroup,
  quantity: number,
  voltage: number,
  pf: number,
  phase: PhaseConfig,
): number {
  switch (group.unit) {
    case 'amps':
      return quantity;
    case 'watts':
      // Points are converted at the phase voltage: three-phase loads are
      // assumed balanced, so per-phase current is what matters.
      return phase === 'three'
        ? quantity / (SQRT3 * voltage * pf)
        : quantity / (voltage * pf);
    case 'points':
      // Points have no inherent current; the staircase rules operate on the
      // count directly, so connected load is reported as the rule's own output.
      return NaN;
  }
}

/** Applies a diversity rule, returning demand in amps plus a description. */
function applyRule(
  rule: DemandRule,
  entry: DemandEntry,
  connectedAmps: number,
): { demand: number; description: string; error?: string } {
  switch (rule.kind) {
    case 'full':
      return { demand: connectedAmps, description: '100% of connected load (no diversity)' };

    case 'fixed':
      return { demand: rule.amps, description: `Fixed allowance of ${amps(rule.amps)}` };

    case 'percentage': {
      const d = connectedAmps * (rule.percent / 100);
      const withMin = rule.minimumAmps !== undefined ? Math.max(d, rule.minimumAmps) : d;
      return {
        demand: withMin,
        description:
          `${rule.percent}% of connected load` +
          (rule.minimumAmps !== undefined ? `, minimum ${amps(rule.minimumAmps)}` : ''),
      };
    }

    case 'staircase': {
      const n = entry.quantity;
      if (n <= 0) return { demand: 0, description: 'No points' };
      if (n <= rule.firstCount) {
        return {
          demand: rule.firstAmps,
          description: `${amps(rule.firstAmps)} for the first ${rule.firstCount} points`,
        };
      }
      const extra = n - rule.firstCount;
      const blocks = Math.ceil(extra / rule.blockSize);
      const demand = rule.firstAmps + blocks * rule.blockAmps;
      return {
        demand,
        description:
          `${amps(rule.firstAmps)} for the first ${rule.firstCount} points, ` +
          `plus ${amps(rule.blockAmps)} for each additional ${rule.blockSize} ` +
          `points or part thereof (${blocks} block${blocks === 1 ? '' : 's'})`,
      };
    }

    case 'largest-plus': {
      if (entry.largestItem === undefined) {
        return {
          demand: 0,
          description: '',
          error:
            `Load group ${entry.groupId} uses a "largest appliance plus a ` +
            `percentage of the remainder" rule. The rating of the largest ` +
            `single appliance is required and has not been supplied.`,
        };
      }
      const largest = entry.largestItem;
      if (largest > connectedAmps + 1e-9) {
        return {
          demand: 0,
          description: '',
          error:
            `The largest appliance in group ${entry.groupId} (${amps(largest)}) ` +
            `exceeds the total connected load of that group (${amps(connectedAmps)}).`,
        };
      }
      const remainder = connectedAmps - largest;
      const demand = largest + remainder * (rule.percent / 100);
      return {
        demand,
        description:
          `100% of the largest appliance (${amps(largest)}) plus ${rule.percent}% ` +
          `of the remaining ${amps(remainder)}`,
      };
    }

    case 'per-dwelling': {
      const { y } = interpolate(rule.table, entry.quantity);
      return {
        demand: y * entry.quantity,
        description: `${round(y, 1)} A per dwelling × ${entry.quantity} dwellings`,
      };
    }
  }
}

export function calculateMaximumDemand(
  input: MaximumDemandInput,
): CalcResult<MaximumDemandOutput> {
  const b = builder<MaximumDemandOutput>();
  const refC1 = ref(AS_NZS_3000_2018, 'Appendix C, Table C1', 'Maximum demand');
  b.cite(refC1);
  b.touched(MAX_DEMAND_RULES.status);

  const voltage =
    input.voltage ??
    (input.phase === 'three'
      ? NOMINAL_VOLTAGES.threePhase
      : NOMINAL_VOLTAGES.singlePhase);
  const pf = input.powerFactor ?? 1;

  if (!isPositive(voltage)) b.error('Supply voltage must be greater than zero.');
  if (pf <= 0 || pf > 1) b.error('Power factor must be greater than 0 and at most 1.');
  if (input.entries.length === 0) b.error('Add at least one load to calculate maximum demand.');
  if (b.hasErrors) return b.fail();

  if (input.voltage === undefined) {
    b.assume(`Nominal supply voltage taken as ${voltage} V.`);
  }
  if (input.powerFactor === undefined) {
    b.assume(
      'Power factor assumed to be 1.0 when converting connected watts to amps. ' +
        'Enter the actual power factor for motor and electronic loads.',
    );
  }

  const lines: DemandLine[] = [];
  let totalConnected = 0;
  let totalDemand = 0;

  for (const entry of input.entries) {
    const group = loadGroupById(entry.groupId);
    if (!group) {
      b.error(`Unknown load group "${entry.groupId}".`);
      continue;
    }

    const rule = group.rules[input.installationType];
    if (!rule) {
      b.warn(
        'warning',
        'GROUP_NOT_APPLICABLE',
        `${group.name} has no rule for this installation type`,
        `Load group ${group.id} is not tabulated for ` +
          `${input.installationType.replace('-', ' ')} installations and has been ` +
          `excluded. Assess it separately.`,
        refC1,
      );
      continue;
    }

    if (!isNonNegative(entry.quantity)) {
      b.error(`Quantity for load group ${group.id} must be zero or greater.`);
      continue;
    }
    if (entry.quantity === 0) continue;

    const connectedAmps = toConnectedAmps(group, entry.quantity, voltage, pf, input.phase);
    const applied = applyRule(rule, entry, connectedAmps);

    if (applied.error) {
      b.error(applied.error);
      continue;
    }

    // Point-counted groups have no meaningful "connected amps"; the staircase
    // rule output is the demand, and connected load is reported as the demand
    // at unity diversity so the totals stay honest.
    const connected = Number.isNaN(connectedAmps) ? applied.demand : connectedAmps;

    lines.push({
      groupId: group.id,
      groupName: group.name,
      label: entry.label ?? group.name,
      unit: group.unit,
      quantity: entry.quantity,
      connectedAmps: round(connected, 2),
      demandAmps: round(applied.demand, 2),
      ruleDescription: applied.description,
      diversityFactor: connected > 0 ? round(applied.demand / connected, 3) : 1,
    });

    totalConnected += connected;
    totalDemand += applied.demand;

    b.step(
      `${group.id} — ${entry.label ?? group.name}`,
      amps(applied.demand),
      applied.description,
      group.unit === 'points'
        ? `${entry.quantity} points`
        : group.unit === 'watts'
          ? `${watts(entry.quantity)} connected (${kilowatts(entry.quantity / 1000)})`
          : `${amps(entry.quantity)} connected`,
    );
  }

  if (b.hasErrors) return b.fail();

  // -- multiple dwellings --------------------------------------------------
  if (input.installationType === 'multiple-domestic') {
    b.touched(PER_DWELLING_TABLE.status);
    const dwellings = input.dwellings;
    if (!isPositive(dwellings)) {
      return b.fail(
        'Number of dwellings is required for a multiple-domestic installation.',
      );
    }
    const { y: perDwelling, clamped } = interpolate(AMPS_PER_DWELLING, dwellings);
    const blockDemand = perDwelling * dwellings;
    b.step(
      'Per-dwelling check',
      amps(blockDemand),
      `${round(perDwelling, 1)} A per dwelling × ${dwellings} dwellings`,
      'The per-dwelling method is an alternative to summing individual load ' +
        'groups. Compare both and use engineering judgement.',
    );
    if (clamped) {
      b.warn(
        'warning',
        'DWELLING_COUNT_OUT_OF_RANGE',
        'Dwelling count outside the tabulated range',
        `${dwellings} dwellings falls outside the table; the nearest tabulated ` +
          `value has been used.`,
        refC1,
      );
    }
    if (blockDemand > totalDemand * 1.5 || blockDemand < totalDemand * 0.5) {
      b.warn(
        'warning',
        'DEMAND_METHODS_DISAGREE',
        'The two maximum demand methods disagree substantially',
        `Summing load groups gives ${amps(totalDemand)}; the per-dwelling method ` +
          `gives ${amps(blockDemand)}. Check the inputs and satisfy yourself which ` +
          `is appropriate.`,
        refC1,
      );
    }
  }

  // -- totals --------------------------------------------------------------
  // For a balanced three-phase load the per-phase line current is the same
  // figure as the total demand current — the load is shared across phases, not
  // divided from a single-phase equivalent. Stated explicitly because dividing
  // by three here is a tempting and wrong "correction".
  const perPhase = totalDemand;
  const kva =
    input.phase === 'three'
      ? (SQRT3 * voltage * totalDemand) / 1000
      : (voltage * totalDemand) / 1000;

  b.step(
    'Total connected load',
    amps(totalConnected),
    'Sum of all load groups before diversity',
  );
  b.step(
    'Maximum demand',
    amps(totalDemand),
    'Sum of all load groups after applying diversity',
  );
  b.step(
    'Apparent power',
    `${round(kva, 2)} kVA`,
    input.phase === 'three'
      ? `√3 × ${voltage} V × ${amps(totalDemand)} ÷ 1000`
      : `${voltage} V × ${amps(totalDemand)} ÷ 1000`,
  );

  if (input.phase === 'three') {
    b.step(
      'Per-phase current',
      amps(perPhase),
      'Assuming the load is balanced across all three phases',
    );
    b.assume(
      'Three-phase loads are assumed balanced. Unbalanced installations must be ' +
        'assessed phase by phase — the highest loaded phase governs.',
    );
  }

  const overallDiversity = totalConnected > 0 ? totalDemand / totalConnected : 1;

  if (totalDemand <= 0) {
    b.warn(
      'warning',
      'ZERO_DEMAND',
      'Calculated maximum demand is zero',
      'Check that quantities have been entered for the load groups.',
    );
  }

  return b.build({
    lines,
    totalConnectedAmps: round(totalConnected, 2),
    maximumDemandAmps: round(totalDemand, 2),
    maximumDemandKva: round(kva, 2),
    overallDiversity: round(overallDiversity, 3),
    perPhaseAmps: round(perPhase, 2),
    voltage,
  });
}
