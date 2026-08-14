# Getting BinkyCalc onto a phone, offline

The app makes **no network calls**. The cable tables, derating factors, demand
rules and the AS/NZS reference index are all plain TypeScript compiled into the
JavaScript bundle; jobs and circuit schedules live in on-device storage. There is
no API, no account and no sync.

So once the app is *installed*, it works in a roof space, a basement, a plant
room or the middle of nowhere with the phone in flight mode. The only question is
how to get it installed.

---

## First-time setup

The project is already configured for the `binkycalc` Expo organisation —
`app.json` carries `"owner": "binkycalc"` and the slug `binkycalc`. Without that
`owner` field, EAS would try to create the project under your personal account
instead of the org.

```bash
npm install -g eas-cli
eas login
eas init                    # links to the binkycalc org, writes extra.eas.projectId
```

`eas init` adds a `projectId` to `app.json`. Commit that — it is not a secret,
and every build needs it. It is deliberately not committed already because it is
generated per-project by your account, not something that can be guessed.

## The catch with Expo Go

`npx expo start` and scanning the QR code with Expo Go is the fastest way to look
at the app, **but it is not offline**. Expo Go fetches the JavaScript bundle from
the Metro dev server on your computer every time it starts. Kill the terminal or
leave the Wi-Fi and it stops working.

Use it to try the app out. Don't use it on site.

---

## Android — the easy path

Android lets you install an APK directly, so this needs no paid account and no
app store.

```bash
npm install -g eas-cli
eas login                       # free Expo account
eas build --platform android --profile preview
```

The `preview` profile in `eas.json` is configured with `"buildType": "apk"`,
which is what makes this work — the default `app-bundle` output cannot be
sideloaded.

The build runs on Expo's servers and takes roughly 10–20 minutes on the free
tier. When it finishes you get a URL and a QR code. Open that on the phone,
download the APK, and tap it to install. Android will ask you to allow installs
from that source once.

After that the app is a normal installed app. **Turn the phone to flight mode and
it still works completely.**

To update it later, run the build again and install the new APK over the top.
Saved jobs survive as long as you don't uninstall.

### Android without an Expo account

If you'd rather not use EAS at all, build locally. You need Android Studio with
the SDK and a JDK installed.

```bash
npx expo prebuild --platform android
npx expo run:android --variant release
```

`--variant release` matters. The default debug variant still expects a Metro
server; the release variant embeds the bundle and is genuinely standalone.

The APK is written to
`android/app/build/outputs/apk/release/app-release.apk`, which you can copy to
any Android phone.

---

## iPhone — TestFlight

You have the Apple Developer Program, so this is the good path: installs like a
normal app, runs fully offline, and updates without touching a cable.

```bash
eas build --platform ios --profile production
eas submit --platform ios --latest
```

The first `submit` prompts for your Apple ID and offers to create the App Store
Connect app record for bundle ID `au.binkycalc.app`. Let it. EAS stores the
credentials afterwards, so later submits are non-interactive.

Then in App Store Connect, add yourself as an internal tester under TestFlight.
The build appears within about 10 minutes of upload and installs through the
TestFlight app.

Two things are already configured so you do not hit them on every upload:

- **`autoIncrement: true`** on the production profile, with
  `appVersionSource: "remote"`. Apple rejects a build whose number it has seen
  before; EAS now tracks and bumps it server-side, so you never edit `app.json`
  to ship.
- **`usesNonExemptEncryption: false`** in `app.json`, which becomes
  `ITSAppUsesNonExemptEncryption` in the Info.plist. Without it App Store Connect
  asks the export-compliance question on *every single upload* and holds the
  build until you answer. The app does no networking and no encryption, so
  `false` is the correct answer.

Internal TestFlight builds expire after 90 days. Rebuild and resubmit to refresh.

### If your Apple account already has other apps

Most iOS credentials are per-app and cannot collide with an existing app:

| Thing | Scope | Risk to an existing app |
| --- | --- | --- |
| Bundle ID `au.binkycalc.app` | this app only | none |
| Provisioning profile | one bundle ID | none |
| App Store Connect app record | this app only | none |
| App Store Connect API key | **whole account** | none to create, but see below |
| **Apple Distribution certificate** | **whole team** | **this is the one to watch** |

**The distribution certificate is shared by every app on the team, and Apple
allows only two.** If you already have one and EAS offers to revoke it to make
room, answer **No**. Revoking invalidates signing for every app using that
certificate — builds already on the App Store keep working, but nothing new can
be submitted until you re-issue and re-sign.

The right answer is to let EAS **reuse the existing certificate**. One
certificate legitimately signs any number of apps; that is what it is for. EAS
offers this when it finds one in the account.

The App Store Connect API key is account-wide rather than app-scoped, so the key
generated for BinkyCalc can also manage your other apps. Creating it is additive
and disturbs nothing, but bear the scope in mind before sharing access to the
Expo organisation.

To see exactly what is associated with this app:

```bash
eas credentials          # choose iOS
```

### Ad-hoc, if you want to skip TestFlight

For a handful of known devices with no review step at all:

```bash
eas device:create                                  # register each device UDID
eas build --platform ios --profile preview
```

The `preview` profile uses internal distribution, which produces an install link
that works only on registered devices. Faster than TestFlight for a quick check,
but you must re-register and rebuild for each new device.

### App Store submission

When you eventually list it publicly, the `production` profile already builds
what the store wants. Read `COPYRIGHT.md` before writing the listing — the app
must not be described as a replacement for the Standards, and the design-aid
disclaimer belongs in the store description as well as in the app.

## Which should I pick?

| Situation | Do this |
| --- | --- |
| Just want to look at it | `npx expo start` + Expo Go (not offline) |
| Android phone, want it on site | `eas build -p android --profile preview` |
| Android, no Expo account | `npx expo run:android --variant release` |
| iPhone, ongoing use | `eas build -p ios --profile production` then `eas submit` |
| iPhone, quick check on known devices | `eas device:create` then `-p ios --profile preview` |

---

## Verifying it really is offline

Worth doing once, because it is easy to believe and hard to know:

1. Install a release build by one of the routes above.
2. Put the phone in **flight mode**.
3. Open the app. Run a cable selection, search the reference for
   `bathroom zones`, create a job and add a circuit.
4. Force-quit the app and reopen it. The job should still be there.

Everything should work. If something fails, that is a bug worth reporting —
nothing in this app is supposed to need a connection.

---

## Before you rely on it on site

Read [`DATA_VERIFICATION.md`](DATA_VERIFICATION.md) first. The cable tables that
ship today are placeholders, not the figures from AS/NZS 3008.1.1, and the app
shows a red banner saying so on every affected result. Installing it does not
make that banner untrue.

---

## What would need a connection later

Nothing that exists today. If these get built, they are the only features that
would:

- over-the-air updates (`expo-updates`)
- standards database updates
- cloud backup and sync between devices

All optional. The app is designed so the core never depends on them.
