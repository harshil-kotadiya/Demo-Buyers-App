# AGENTS.md — Aarthik Labs Loan App

Context file for any AI agent/model working on this repo. Read this first.

---

## ⚠️ Critical: Expo SDK 56

**Expo has changed substantially. Read the exact versioned docs at
https://docs.expo.dev/versions/v56.0.0/ before writing any code.** Do not rely on
patterns from older Expo/React Native versions — APIs, defaults, and routing have
moved on. In particular: SDK 56 dropped the direct `@react-navigation/*` dependency;
use **expo-router**'s own `Stack` / `Tabs` APIs only (e.g. `Stack.Protected` for auth
gating). **Expo Go is NOT supported on SDK 56** — run with `npx expo run:android` /
`run:ios` (dev client) or EAS Build, never Expo Go.

---

## What this project is

A **mock React Native (Expo) app that integrates the Aarthik Labs "Hybrid ONDC
Personal Loan" API**. It walks a borrower through a personal-loan journey end to end:

```
login (mock auth)
  → home (dispatcher / resume)
    → borrower form            ── API 1: start journey (POST)
      → polling                ── API 2: poll offers (GET, repeated)
        → offers list
          → Account Aggregator WebView (connect banks → unlock more offers)
          → offer detail       ── API 3: hosted offer (GET)
            → Hosted WebView (lender-hosted completion, bridge messaging)
              → external lender WebView (optional handoff)
                → in-progress  (terminal "Loan In Progress" screen)
```

It was originally specced as a Flutter app, then rebuilt in React Native. The parent
folder is still named `flutter app` (stale name, harmless). The actual project root is
`aarthik-loan-app/`.

This is a **test/integration app**, not production: auth is mocked, the API key is a
test key, and IDs are generated client-side.

---

## Tech stack

| Concern | Choice |
| --- | --- |
| Framework | Expo SDK **56**, React **19.2**, React Native **0.85** (New Architecture / Fabric ON, Hermes ON, edge-to-edge ON) |
| Language | TypeScript (`strict`) |
| Routing | **expo-router** (file-based, `src/app/`), `Stack.Protected` for auth gating |
| State | **Zustand** (`src/state/`), 3 stores, all hydrated from storage at startup |
| HTTP | **axios** single client with request/response interceptors (`src/services/httpClient.ts`) |
| WebView | **react-native-webview** (real external URLs + JS bridge). NOT Expo's `'use dom'` |
| Storage | **AsyncStorage** for general state; **expo-secure-store** for the API token (with a web fallback) |
| IDs | **expo-crypto** (`randomUUID`, `getRandomBytes`) |
| Animations | react-native-reanimated 4 + react-native-worklets (Babel preset handles plugins) |

---

## Project structure (`aarthik-loan-app/src/`)

```
app/                       expo-router screens (file = route)
  _layout.tsx              root: hydrates stores, Stack + Stack.Protected auth gate
  login.tsx                mock login (any email; password ignored)
  index.tsx                home / dispatcher (resume or start, settings, logout)
  settings.tsx             runtime override of Base URL + API key + verbose logging
  form.tsx                 borrower details form → API 1 (start journey)
  polling.tsx              polls API 2 until offers are ready, then → offers
  offers.tsx               ready / AA-gated / pending offer lists
  aa-webview.tsx           Account Aggregator WebView
  offer-detail.tsx         single offer detail → API 3 (hosted offer)
  hosted-webview.tsx       lender-hosted completion WebView (bridge)
  external-webview.tsx     external lender step WebView
  in-progress.tsx          terminal status screen
components/                presentational + form controls
  PrimaryButton, ScreenContainer, LabeledInput, LabeledDropdown,
  LabeledDatePicker, Checkbox, CollapsiblePanel, SectionTitle,
  DetailRow, OfferCard
config/appConfig.ts        DEFAULT_BASE_URL, DEFAULT_API_KEY, poll intervals, JourneyStage
constants/theme.ts         Colors, Spacing, Radius
models/                    API request/response types (borrower, offers, hosted, bridge)
services/
  httpClient.ts            axios instance + interceptors (adds Authorization: Bearer, logs)
  aarthikLabsApi.ts        the 3 endpoint functions
state/
  authStore.ts             isLoggedIn, email, borrowerProviderId
  settingsStore.ts         baseUrl, bearerToken (API key), verboseLogging
  journeyStore.ts          correlationId, journeyId, stage, offersResponse, selectedOfferId, hostedResponse
storage/
  keys.ts                  storage key constants
  storage.ts               get/set/json + secure get/set (web-safe)
utils/
  uuid.ts                  generateUuid, generateBorrowerProviderId, generateIdempotencyKey
  validators.ts            form validators
webview/
  bridge.ts                JS injected into WebViews + message parsing
  AarthikLabsWebView.tsx   wrapper exposing window.AarthikLabs.postMessage(...)
```

`@/` is the path alias for `src/` (see `tsconfig.json`).

---

## API integration

Three endpoints in `src/services/aarthikLabsApi.ts`, all under
`/api/v1/hybrid/personal-loan/borrowers/{borrowerProviderId}/...`:

1. **`startJourney`** — `POST .../journey` (body = borrower profile). Headers:
   `Idempotency-Key`, `Content-Type: application/json`.
2. **`pollOffers`** — `GET .../journey/offers?journeyID=...`. Header: `x-correlation-id`.
3. **`getHostedOffer`** — `GET .../journey/offers/{offerId}/hosted?journeyID=...`.

**Auth:** every request gets `Authorization: Bearer <bearerToken>` from `settingsStore`
(`src/services/httpClient.ts`). The token defaults to `DEFAULT_API_KEY` in
`appConfig.ts` and can be overridden in the in-app Settings screen.

### Hard-won API contract facts (verified against live preprod)

These differ from the original scaffold — **trust these, not the original spec**:

- **Upstream base URL:** `https://preprod.credit.ondc.aarthikbandhu.aarthiklabs.com`.
  Note `DEFAULT_BASE_URL` in `appConfig.ts` may currently point at the local CORS
  proxy `http://localhost:8010` for web testing (see below) — on a real Android device
  set Base URL back to the preprod URL (a device can't reach your PC's localhost).
- **`borrowerProviderId` is generated as a UUID** via `generateBorrowerProviderId()`.
  `authStore` migrates any previously stored non-UUID id automatically.
- **`bureau` is optional and must be omitted** from the start-journey body (sending it
  contributed to a 500). It's `bureau?` in the type; the bureau UI was removed.
- **start-journey success = `operation.status: "ACCEPTED"`** (phase `"DISCOVERY_PENDING"`),
  NOT `"SUCCESS"`. The form treats the journey as started when `data.journey.id` exists.
  API 1 also returns `data.operation.polling`; use its `nextPoll` time before the first
  API 2 `/offers` request.
- **Offers poll (API 2) response:** includes `data.polling` with `shouldPoll`,
  `lastPoll`, and `nextPoll`. Keep polling while `shouldPoll === true`; use the
  `nextPoll - lastPoll` interval when available and the fallback interval otherwise.
  Each offer has
  `status` `OFFER_RECEIVED` (ready, has `offerID`) or `OFFER_AWAITED` (pending, nulls).
  Offer classification is **per-offer**: `ready` = RECEIVED + offerID + !expired;
  `aa-gated` = awaited & `consentHandleAvailable === true`; `pending` = awaited otherwise.
  **Do NOT gate by `account_aggregator.lenders` membership** — a lender listed there can
  still have a ready offer that must display. Money fields may be null OR carry units
  (e.g. `"17500 INR"`); `OfferCard.formatAmount` leaves non-numeric strings as-is.
- **API 3 (hosted offer) response shape is still the original scaffold and has NOT been
  verified against live preprod.** Reconcile it when a real response is available.

---

## Running the app

All commands run from `aarthik-loan-app/`:

```bash
npm run android   # expo run:android (dev client) — the real target, WebViews work, no CORS
npm run ios       # expo run:ios
npm run web       # expo start --web (localhost:8081) — quick UI checks only
npm start         # expo start (press a / w to choose platform)
npm run proxy     # local CORS proxy on :8010 (web only — see below)
npm run lint      # eslint
npx tsc --noEmit  # typecheck
```

### Web vs native

- **Native (Android/iOS)** is the real target. WebView screens (AA, hosted, external)
  only work here — `react-native-webview` has no web implementation.
- **Web** is for fast iteration on the non-WebView screens. Two browser-only caveats:
  - **CORS:** the preprod API doesn't send CORS headers for `localhost`. Run
    `npm run proxy` (forwards `:8010` → preprod, adds CORS, logs full request/response)
    and set the app's Base URL (Settings) to `http://localhost:8010`. Native has no CORS.
  - `expo-secure-store` has no web build — `storage.ts` falls back to AsyncStorage on web.

The CORS proxy (`scripts/dev-proxy.js`) logs every request payload and response — the
primary tool for debugging API calls. `PROXY_LOG_AUTH=1` reveals the full token.

---

## Conventions & gotchas (things that have bitten us)

- **Use `type`, not `interface`** — project convention; the codebase has no `interface`.
- **Android (Fabric) text truncation:** a `<Text>` whose width is intrinsic inside an
  `alignItems: 'center'` parent gets measured too narrow and truncates ("Log…"). Fix
  pattern: give such Text `alignSelf: 'stretch'` + `textAlign: 'center'` and do NOT use
  `numberOfLines={1}`. See `PrimaryButton.tsx`. **Web renders fine even when Android is
  broken** — verify text/layout on an actual Android device, not just web.
- **`expo-secure-store` keys** must match `^[\w.-]+$` (alphanumeric, `.`, `-`, `_`) — no
  colons. See `storage/keys.ts` (`settings.bearerToken`, not `settings:bearerToken`).
- **Edge-to-edge is ON** on Android — use `react-native-safe-area-context` insets (the
  app already wraps screens in `ScreenContainer` with `SafeAreaView`).
- **`ScreenContainer`** centers content in a max-width (480px) column so wide
  screens/web don't stretch edge to edge.
- Stores hydrate once in `_layout.tsx` before the UI renders; the axios interceptor
  reads `settingsStore` live, so a Base URL / token change applies on the next request.

---

## Verifying changes

- Always run `npx tsc --noEmit` and `npm run lint` (both should pass clean).
- For API behavior, hit the endpoint through the proxy and read its logs, or call the
  upstream directly (no browser = no CORS). A structured error envelope with
  `request_id` / `correlation_id` means you reached a real endpoint.
- For UI, native device is authoritative; web is a fast first check but misses
  Fabric-specific rendering bugs.

---

## Known open items

- **API 3 (hosted offer) shape** is unverified against live preprod — see above.
- The full flow has been verified through **API 1 (200) and API 2 (offers render
  correctly)**; AA/hosted/external WebView bridge flows are implemented but not yet
  exercised end-to-end against live preprod.

---

## Codebase index

For a file-by-file implementation map, route/service/state overview, and verification
runbook, also read `CODEBASE_INDEX.md`.
