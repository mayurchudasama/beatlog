# BeatLog

An offline-first visit logger for field sales agents on their daily beat.

FieldVisits is a bare React Native CLI app for field agents to log shop visits when connectivity is unreliable. Visits are saved on the device first, shown with their sync state, and sent to a small in-app API stub when the device is online. The app includes today's visit list, a visit form, local persistence, retry behavior, and Android-first navigation with iOS project support.

## How offline sync works

- Saving a visit writes it to AsyncStorage before starting sync, so the visit is available immediately and survives an app restart.
- The repository serializes reads and writes through one queue. This protects concurrent status updates from overwriting one another.
- A single-flight sync service sends pending visits and ignores overlapping runs (coalescing one follow-up trigger).
- Failed sends retry with exponential backoff: 1 second, doubling each time, capped at 30 seconds.
- Every visit has a client-generated UUID. The stub API remembers accepted IDs and treats repeated IDs as success, making retries idempotent.
- At startup, visits left in `syncing` are reset to `pending` in case the app was killed during a send.
- NetInfo blocks sends while offline and starts sync again when connectivity returns. Manual sync, pull-to-refresh, and scheduled retries use the same service.

The API is an in-app stub, not a remote service. Its default 30% failure rate is randomized to demonstrate failure and retry states. Its set of accepted IDs exists only in memory and is cleared when the app process ends.

## Prerequisites

- Node.js version specified in [.nvmrc](.nvmrc) (use `nvm install` and `nvm use` when using nvm).
- JDK 17.
- Android Studio with the Android SDK and an emulator or connected Android device.
- For iOS builds: Xcode and the iOS development tools supported by the installed React Native version.

## Run on Android

From the `FieldVisits` directory:

```sh
npm install
npm run android
```

`npm run android` builds and launches the app on an available emulator or connected device. After adding or changing native dependencies, do a full native rebuild; Fast Refresh alone does not install native code.

## Tests

```sh
npm test
```

Jest tests cover local persistence, serialized concurrent updates, recovery of visits left syncing, corrupt stored data, sync success and failure, retry with fake timers and capped backoff, idempotent duplicate IDs, offline deferral, and single-flight sync triggers.

## Try the offline flow

1. Turn Airplane mode on and wait for the offline banner.
2. Log one or more visits; they should remain `Pending`.
3. Kill the app from the recent-apps screen.
4. Reopen the app and confirm the visits remain pending.
5. Turn Airplane mode off and wait for the visits to sync (the stub may fail before succeeding).

## Decisions and tradeoffs

- AsyncStorage stores the visit array under one key. It keeps the demo dependency set small and is adequate for a small local list, but every mutation rewrites the serialized collection.
- The in-app stub avoids secrets and backend setup while demonstrating offline and retry behavior. It does not provide durable server storage, real authentication, or cross-device synchronization.
- UUIDs are generated on the client so visits can be retried with a stable idempotency key.

## What I would do next

- Move to SQLite with one row per visit for more efficient queries and updates.
- Use Android WorkManager for reliable background sync when the app is closed.
- Add an optional photo of the shop front.
- Define server conflict handling and durable idempotency on a real backend.
- Add end-to-end coverage with Detox or Maestro.

## Screen recording

[Watch the offline-to-online screen recording](https://drive.google.com/file/d/1I5y_K8F-IZ2B4E-doM7dVRLGZqYNmdiT/view?usp=sharing).
