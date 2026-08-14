# Working on BinkyCalc

## Expo

Expo has changed. Read the exact versioned docs at
https://docs.expo.dev/versions/v57.0.0/ before writing any Expo-specific code.

## The one rule that matters

**`src/engine/` must never import from React, React Native, or any platform
module.** The whole test strategy depends on it: 275 tests run in plain Node in
about three seconds because the engine is a pure library. Adding a single
`react-native` import to it forces native mocking on the entire suite.

Screens collect input and render results. They contain no electrical logic.

## Before changing a calculation

Read [`docs/DATA_VERIFICATION.md`](docs/DATA_VERIFICATION.md) first. The
reference tables are placeholders, not the Standards' figures, and the app
surfaces that to users automatically. Do not mark a dataset `'verified'` without
actually checking it against a licensed copy and recording the sign-off.

## Before touching the reference index

Read [`docs/COPYRIGHT.md`](docs/COPYRIGHT.md). No AS/NZS text may be reproduced.
Summaries are original prose written for this app. A test enforces that
`licensedText` is empty everywhere.

## Conventions

- Every calculator returns `CalcResult<T>` built with `builder<T>()`. Call
  `.step()` for working, `.warn()` for findings, `.assume()` for anything filled
  in on the user's behalf, `.cite()` for standards, `.touched()` for datasets.
- A compliance failure is `warnings: [{severity: 'fail'}]` with `ok: true`. The
  calculation succeeded; the design failed. Never conflate the two.
- Never guess a missing input. Return an error and let the UI ask.
- `CalcResult.value` carries unrounded numbers. Rounding is for display, and
  lives in `steps`.

## Commands

```bash
npm test           # engine + store unit tests
npm run typecheck  # tsc --noEmit
npm start          # Expo dev server
```
