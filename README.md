# BinkyCalc

An offline-first electrical calculator and Australian Standards reference for
electricians, apprentices, contractors and electrical engineers.

React Native + Expo, TypeScript, iOS and Android from one codebase. Everything
works with no internet connection: all calculators, all tables, the reference
index, and saved jobs.

> ## ⛔ Not ready for design work
>
> The calculation engine is complete and tested. The **reference data is not
> verified** — the AS/NZS 3008.1.1 and AS/NZS 3000 Appendix C tables ship as
> placeholders, because those tables are copyright and cannot be transcribed
> without a licensed copy.
>
> The app knows this and says so: every affected result carries a blocking
> red banner. See [`docs/DATA_VERIFICATION.md`](docs/DATA_VERIFICATION.md) for
> exactly what must be replaced and how.

---

## Running it

```bash
npm install
npm start          # then press i / a, or scan the QR with Expo Go
npm run ios
npm run android
npm test           # 289 unit tests
npm run typecheck
```

### A note on `npm audit`

`npm install` reports high-severity advisories against `metro`, `@expo/cli` and
friends. **Do not run `npm audit fix --force`.** Its proposed "fix" is to
downgrade `expo` to SDK 53 and `react-native` to 0.72 — npm's resolver picks an
older version satisfying the advisory range without understanding it is a
four-major-version regression.

All of these are in the build toolchain, which runs on a developer machine
during bundling and is not shipped in the app. They clear when Expo patches them
upstream; re-check after an SDK bump.

## Getting it on a phone, offline

The app makes no network calls at all — the tables and reference index compile
into the bundle, jobs live in on-device storage. Once installed it works in
flight mode.

Note that **Expo Go is not offline**: it pulls the bundle from your dev server
each launch. For real on-site use you need an installed build. On Android that
is a single command and no paid account:

```bash
eas build --platform android --profile preview   # produces an installable APK
```

iOS needs an Apple Developer membership for TestFlight, or a Mac for a 7-day
local build. Full instructions, including a no-Expo-account local build path and
how to verify offline operation, are in [`docs/INSTALLING.md`](docs/INSTALLING.md).

## Architecture

The central decision is that **the calculation engine is a pure TypeScript
library with no React Native import anywhere in it.**

```
src/
├── engine/              ← pure TS. No React, no React Native, no platform APIs.
│   ├── types.ts             domain types and the CalcResult envelope
│   ├── standards.ts         versioned standards registry
│   ├── result.ts            ResultBuilder — the shown-working accumulator
│   ├── dataQuality.ts       provenance roll-up and the blocking banner
│   ├── units.ts             formatting, interpolation, step lookup
│   ├── data/                tables: cables, derating, protection, conduit, demand
│   ├── calc/                the calculators
│   ├── nlp/                 Electrician Mode request parser
│   └── reference/           AS/NZS 3000 clause index and search
├── store/               ← offline persistence (AsyncStorage behind an adapter)
├── ui/                  ← design tokens and presentational components
├── screens/             ← one file per screen, no calculation logic
└── navigation/          ← route types
```

That separation is what makes 275 tests run in three seconds in plain Node with
no device, no simulator and no native mocking.

### Every result shows its working

No calculator returns a bare number. Each returns a `CalcResult`:

```ts
interface CalcResult<T> {
  ok: boolean;
  value?: T;
  steps: CalcStep[];        // the working, line by line
  warnings: Warning[];      // compliance findings, severity info/warning/fail
  assumptions: string[];    // anything the engine filled in for the user
  references: StandardRef[];// every standard consulted
  dataStatus: DatasetStatus;// worst provenance touched
  errors: string[];
}
```

A single `ResultView` component renders that envelope, and every calculator
screen uses it. That is a structural guarantee rather than a convention: there
is no code path that produces an answer without the working beside it.

Note that a compliance failure does **not** set `ok: false`. The calculation
succeeded; the design failed. Both need to be visible, and conflating them would
hide the more important one.

### Data provenance is enforced, not documented

Each dataset declares where it came from:

```ts
export const CCC_TABLE: Dataset<...> = {
  status: 'unverified',
  ref: ref(AS_NZS_3008_1_1_2017, 'Tables 4–21'),
  provenance: 'PLACEHOLDER DATASET — NOT the Standard\'s figures...',
  data: { ... },
};
```

Calculators call `.touched(dataset.status)` as they consult data, the builder
keeps the worst status seen, and `dataQuality.ts` turns that into a banner. Mark
the last dataset `'verified'` and the banners disappear on their own — there is
no second switch to remember to flip.

## What is implemented

### Calculators

| | Notes |
| --- | --- |
| **Maximum demand** | Load groups A–J, three installation types, declarative diversity rules, per-dwelling cross-check |
| **Cable selection** | Walks every standard size and reports PASS/FAIL per constraint, plus which constraint governed |
| **Voltage drop** | 1φ/3φ, Cu/Al, power factor, parallel conductors, explicit one-way vs total-circuit length |
| **Cable derating** | Ambient, grouping, arrangement, burial depth, soil resistivity |
| **Conduit fill** | Space factor check, or size the conduit for a given bundle |
| **Earth fault loop** | Zs, prospective fault current, max Zs for the device curve, max run length |
| **Short circuit** | PSSC and required breaking capacity |
| **Power & current** | kW↔A, kVA, kVAr, Ohm's law from any two of four, power factor correction |
| **Electrician Mode** | Plain-English circuit description → cable selection, asking only for what is missing |

### Reference

Offline search over an AS/NZS 3000 clause index — clause numbers, original
plain-English summaries, keywords and cross-references. The searches named in
the brief (`socket outlet height`, `bathroom zones`, `RCD`, `voltage drop`,
`minimum cable size`, `switchboard`, `earthing`, `IP rating`, `consumer mains`)
each have a test asserting the right entry ranks first.

No Standard text is reproduced. See [`docs/COPYRIGHT.md`](docs/COPYRIGHT.md).

### Jobs and circuit schedules

Create a job, add circuits, get a schedule that is re-checked on every view.
Each row is audited for capacity after derating, voltage drop, Ib ≤ In ≤ Iz
coordination, earth conductor size and RCD presence — and a failing row suggests
the next size that would fix it. All on-device; no account, no network.

## Electrician Mode

The standout feature from the brief. Type:

```
32 A single-phase circuit, 35 m, TPS, clipped direct
```

The parser reads the current, phase, length, insulation and installation method,
then asks only for conductor material, ambient temperature, grouping and — the
one that matters most — whether that 35 m is one-way or total circuit length.

It is a deterministic rule-based parser, not a language model: it runs offline,
it is unit-tested, and **it never invents a value.** Anything it cannot read
with confidence is reported as missing and asked for.

## Testing

275 tests. Not coverage theatre — they encode things that would actually be
wrong:

- **Hand-calculation checks.** Voltage drop against a manually computed figure;
  fault loop against R1+R2 worked by hand.
- **Physical relationships.** Three-phase drop is √3/2 of single-phase, not half.
  Two conductors in parallel halve the drop. Aluminium always rates below copper.
  Free air always rates above thermal insulation.
- **The length-basis trap.** 30 m one-way and 60 m total-circuit must produce
  identical results, and the working must say which was used.
- **Refusal to guess.** The maximum-demand engine returns an error rather than
  assuming the largest appliance in a largest-plus-remainder group. The parser
  reports missing fields rather than defaulting them.
- **Table integrity.** Every table is checked for monotonicity, completeness
  across every UI-reachable combination, and physically sane ranges. These will
  catch a fat-fingered digit when the real Standard values are transcribed.
- **Copyright guard.** A test asserts no reference entry carries Standard text.
- **Self-consistency.** Where a calculator reports a limit (max length, next
  suitable size, recommended conduit), a test feeds that answer back in and
  asserts it passes.

```bash
npm test
npm run test:coverage
```

## Adding a calculator

1. Add a module under `src/engine/calc/` returning `CalcResult<T>` via
   `builder<T>()`. Call `.step()` for each line of working, `.warn()` for
   findings, `.assume()` for anything you filled in, `.cite()` for standards and
   `.touched()` for each dataset consulted.
2. Add `src/engine/calc/yourCalc.test.ts`.
3. Add a screen under `src/screens/` that collects inputs and renders
   `<ResultView result={...} />`.
4. Register the route in `src/navigation/types.ts` and `App.tsx`, and add it to
   `CALCULATORS` in `HomeScreen.tsx`.

No electrical logic belongs in a screen.

## Adding a standard

Standards are versioned in `src/engine/standards.ts` so a future edition can be
added without touching calculation code:

```ts
export const AS_NZS_3000_2026: StandardId = {
  designation: 'AS/NZS 3000',
  edition: '2026',
};
```

Requirements from different Standards are never mixed without naming the source
— each result lists every standard it drew on.

## Roadmap

Implemented above; not yet built:

- Motors and motor starting current
- Solar / PV (AS/NZS 5033) and grid-connect inverters (AS/NZS 4777.1)
- EV charger sizing beyond the maximum-demand load group
- Battery and generator sizing
- Cable tray fill
- Transformer calculations
- Cloud backup and multi-device sync (the only features that would need network)

The engine is structured so each is a new module under `calc/` plus a screen —
no changes to existing calculators.

## Licence and disclaimer

Code: see [`LICENSE`](LICENSE).

This app is a design aid. It is not a substitute for the Australian Standards,
for the requirements of your electrical safety regulator or supply authority, or
for your own professional judgement. Verify every installation against the
current applicable Standards, manufacturer requirements and regulatory
requirements.
