# Getting BinkyCalc onto a phone, offline

The app makes **no network calls**. The cable tables, derating factors, demand
rules and the AS/NZS reference index are all plain TypeScript compiled into the
JavaScript bundle; jobs and circuit schedules live in on-device storage. There is
no API, no account and no sync.

So once the app is *installed*, it works in a roof space, a basement, a plant
room or the middle of nowhere with the phone in flight mode. The only question is
how to get it installed.

---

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

## iPhone — harder, thanks to Apple

Apple does not allow sideloading, so there are three options and each has a cost.

### TestFlight (best for real use)

Needs an **Apple Developer Program membership**, currently about A$149/year.

```bash
eas build --platform ios --profile preview
eas submit --platform ios
```

Then invite yourself as a TestFlight tester. Installs like a normal app and runs
fully offline. Builds expire after 90 days, so you re-upload quarterly.

### Free Apple ID with a Mac

If you have a Mac, Xcode will install to your own device with a free Apple ID:

```bash
npx expo prebuild --platform ios
npx expo run:ios --configuration Release --device
```

Free, but the provisioning profile **expires after 7 days** and the app stops
launching until you rebuild. Fine for testing, painful for daily use.

### Ad-hoc distribution

Also needs the paid Developer Program. Register each device's UDID, then
`eas build --platform ios --profile preview` produces an `.ipa` installable via
a link. Useful for a handful of known devices without TestFlight review.

---

## Which should I pick?

| Situation | Do this |
| --- | --- |
| Just want to look at it | `npx expo start` + Expo Go (not offline) |
| Android phone, want it on site | `eas build -p android --profile preview` |
| Android, no Expo account | `npx expo run:android --variant release` |
| iPhone, ongoing use | Apple Developer Program + TestFlight |
| iPhone, own a Mac, testing only | `npx expo run:ios --configuration Release --device` |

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
