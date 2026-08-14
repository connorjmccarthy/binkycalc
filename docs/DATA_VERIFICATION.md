# Data verification — required before release

**Status: NOT COMPLETE. This app must not be given to an electrician for design
work until this document is worked through and signed off.**

## The problem

BinkyCalc's arithmetic is tested. Its *data* is not verified.

The tables that AS/NZS 3008.1.1 and AS/NZS 3000 Appendix C contain — cable
current-carrying capacities, rating factors, maximum demand diversity factors —
are copyright Standards Australia. They cannot lawfully be copied out of the
Standard into an app without a licence, and they were not available to whoever
wrote this code.

So the app ships with **placeholder tables**. They are:

- dimensionally sensible (amps, not volts)
- monotonic in the directions physics requires (bigger cable carries more; hotter
  ambient derates further; more circuits in a group derates further)
- complete across every combination the UI can request

They are **not** the Standard's numbers. A cable size that this app recommends
today may be wrong.

## How the app handles this

Every dataset in `src/engine/data/` carries a `status` field:

| status | meaning |
| --- | --- |
| `verified` | checked value-by-value against the cited Standard, and recorded below |
| `derived` | computed from verified data by a stated formula |
| `illustrative` | typical industry or manufacturer values, not from a Standard |
| `unverified` | **placeholder — not the Standard's figures** |

`src/engine/dataQuality.ts` rolls these up. Any calculation that touches an
`unverified` dataset returns `dataStatus: 'unverified'`, and `ResultView`
renders a red blocking banner above the result. The home screen shows the same
banner while any dataset is unverified.

There is no separate switch to remember: **the banner disappears automatically
when the last dataset is marked `verified`.**

## What needs doing

Obtain a licensed copy of each Standard, then for each dataset below, transcribe
the real values, double-check every entry, and change `status` to `'verified'`.

### 1. `CCC_TABLE` — `src/engine/data/installation.ts`

Source: **AS/NZS 3008.1.1**, current-carrying capacity tables.

This is the highest-risk dataset. The placeholder currently derives every
combination from one base table using multipliers for core count, insulation
class and conductor material. **That derivation must be removed.** The Standard
tabulates each combination independently and the relationships are not simple
multiples. Replace `baseCcc()` with direct lookups per
(material × insulation × cores × installation method × size).

The existing table-integrity tests in `src/engine/data/tables.test.ts` will keep
working and will catch transcription slips — a mistyped digit that breaks
monotonicity fails the suite.

### 2. `AMBIENT_FACTORS`, `GROUPING_FACTORS`, `BURIAL_FACTORS` — `src/engine/data/derating.ts`

Source: **AS/NZS 3008.1.1**, rating factor tables.

Check in particular:
- which base ambient each table assumes (30 °C air / 25 °C soil in the placeholder)
- whether grouping factors are step or interpolated (the placeholder uses step
  lookup, which is the conservative reading)
- whether the Standard's grouping tables are indexed by circuits or by cables

### 3. `MAX_DEMAND_RULES` and `PER_DWELLING_TABLE` — `src/engine/data/maxDemand.ts`

Source: **AS/NZS 3000:2018 Appendix C**, Table C1 and following.

The *structure* here is deliberate and should survive verification: rules are
declarative (`staircase`, `percentage`, `largest-plus`, `per-dwelling`, `full`)
and interpreted by `calculateMaximumDemand`. Verification means checking the
coefficients in this one file, not auditing calculation code.

Check:
- the load group letters and what each covers
- the staircase coefficients (first N points at X A, then Y A per Z points)
- which groups use largest-plus-remainder and at what percentage
- the per-installation-type columns
- whether Amendment 2 changed anything, particularly around EV charging (group J)

### 4. `EARTH_CONDUCTOR_TABLE` — `src/engine/data/protection.ts`

Source: **AS/NZS 3000:2018 Table 5.1**.

Also confirm the aluminium rows, which the placeholder does not carry
separately.

### 5. `REACTANCE_50HZ` — `src/engine/data/conductors.ts`

Source: **AS/NZS 3008.1.1** cable reactance tables.

Marked `illustrative` rather than `unverified` because the values are typical
and the effect on voltage drop is small below about 35 mm². It matters for
large-conductor and low-power-factor work.

### 6. `CONDUIT_TABLE` and `CABLE_DIAMETER_TABLE` — `src/engine/data/conduit.ts`

Source: manufacturer data sheets for the conduit and cable actually being
installed, plus **AS/NZS 2053** for conduit dimensions.

These are legitimately `illustrative` — real product dimensions vary by
manufacturer and duty. Consider letting the user enter a measured diameter.

Also confirm the space factor limits in `SPACE_FACTOR_LIMITS` against
AS/NZS 3000 Clause 3.10.2. The 40/35/30/25% figures are long-standing design
practice rather than verbatim Standard requirements, and the UI says so.

## Already verified

### `RESISTANCE_20C` — `src/engine/data/conductors.ts`

Source: **IEC 60228** (adopted in Australia as AS/NZS 1125), maximum DC
resistance of Class 2 stranded conductors at 20 °C. These are published
international standard values, not Australian-Standard-copyright figures.

Temperature correction uses α₂₀ = 0.00393/°C for copper and 0.00403/°C for
aluminium, applied as R(t) = R₂₀ × [1 + α(t − 20)].

## Beyond the tables

Verification is necessary but not sufficient. Before release, also:

1. **Work authoritative examples end to end.** Take worked examples from the
   Standards, from TAFE course material and from an established calculator, and
   check BinkyCalc reproduces them. Add each as a test case.

2. **Have a licensed electrical engineer review the engine.** Particularly
   `cableSelection.ts` (the constraint ordering), `maximumDemand.ts` (the rule
   interpreter) and `earthFault.ts` (the tripping-current assumption — the
   placeholder uses the upper magnetic limit of the MCB curve, which is the
   conservative choice, but confirm it matches how the Standard expects
   disconnection time to be demonstrated).

3. **Confirm the voltage drop basis.** The engine computes from R and X at
   conductor operating temperature, which makes power factor explicit. The
   AS/NZS 3008.1.1 tables give mV/A/m at a stated power factor. Cross-check the
   engine's `mvPerAmpPerMetre` output against the printed tables for a spread of
   sizes.

4. **Decide the licensing position on reference text.** See
   [`COPYRIGHT.md`](COPYRIGHT.md).

## Sign-off

| Dataset | Standard used | Checked by | Date |
| --- | --- | --- | --- |
| CCC_TABLE | | | |
| AMBIENT_FACTORS | | | |
| GROUPING_FACTORS | | | |
| BURIAL_FACTORS | | | |
| MAX_DEMAND_RULES | | | |
| PER_DWELLING_TABLE | | | |
| EARTH_CONDUCTOR_TABLE | | | |
| REACTANCE_50HZ | | | |
| CONDUIT_TABLE | | | |
| CABLE_DIAMETER_TABLE | | | |

When every row is signed and every `status` is `'verified'`, the test
`data provenance › still has datasets awaiting verification against the
Standards` in `src/engine/data/tables.test.ts` will fail. That failure is the
signal to invert the assertion to `expect(pending).toHaveLength(0)` — after
which it guards against anyone silently reintroducing unverified data.
