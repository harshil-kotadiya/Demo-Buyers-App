# CODEBASE_INDEX.md - Aarthik Loan App

Generated on 2026-06-17 for future agents working in this repository.

Read `AGENTS.md` first. This file is an implementation index: where code lives,
how the app flows, which files are important, and what to verify after changes.

## Repository Snapshot

- Root: `D:\aarthik labs\flutter app\aarthik-loan-app`
- App type: Expo SDK 56 React Native app with Expo Router.
- Main entry: `expo-router/entry` from `package.json`.
- Source root: `src/`
- Path aliases from `tsconfig.json`:
  - `@/*` -> `src/*`
  - `@/assets/*` -> `assets/*`
- TypeScript is strict.
- Project convention: prefer `type` over `interface`.

## Commands

Run from the repository root:

```bash
npm run android      # Native Android dev client; real target
npm run ios          # Native iOS dev client
npm run web          # Expo web for fast non-WebView UI checks
npm start            # Expo start
npm run proxy        # Local web CORS proxy on localhost:8010
npm run lint         # Expo ESLint
npx tsc --noEmit     # TypeScript check
```

Important: Expo Go is not supported for this SDK/project. Use native dev builds
or EAS builds for WebView behavior.

## Runtime Flow

Main borrower journey:

```text
login
  -> home / resume dispatcher
    -> borrower form
      -> polling offers
        -> offers list
          -> Account Aggregator WebView
          -> offer detail
            -> hosted lender WebView
              -> external lender WebView, when requested
                -> in-progress terminal screen
```

Route files are in `src/app/`.

## App Routes

- `src/app/_layout.tsx`
  - Hydrates auth, settings, and journey stores before rendering routes.
  - Uses Expo Router `Stack` and `Stack.Protected` for auth gating.
  - Auth-only route: `login`.
  - Logged-in routes: `index`, `settings`, `form`, `polling`, `offers`,
    `aa-webview`, `offer-detail`, `hosted-webview`, `external-webview`,
    `in-progress`.

- `src/app/login.tsx`
  - Mock login. Any email is accepted; password is ignored.
  - Login resolves or creates a UUID `borrowerProviderId`.

- `src/app/index.tsx`
  - Home screen and journey resume dispatcher.
  - Maps `JourneyStage` values to the route that should resume.
  - Can reset the current journey and start a new application.

- `src/app/settings.tsx`
  - Lets testers override Base URL, bearer token, and verbose logging.
  - Changes apply to the next API request because the axios interceptor reads
    the settings store live.

- `src/app/form.tsx`
  - Borrower profile form with local validation.
  - Builds `StartJourneyRequest` and calls API 1 through `startJourney`.
  - Omits `bureau` from the request body. Do not re-add it unless the API
    contract changes.
  - Treats a returned `data.journey.id` with no `error` as journey start,
    because success may be `operation.status: "ACCEPTED"`.

- `src/app/polling.tsx`
  - Repeatedly calls API 2 through `pollOffers`.
  - Moves to `/offers` once any ready offer exists or `data.polling.shouldPoll`
    becomes false.
  - Stores the latest offers response and moves stage to `OFFERS`.

- `src/app/offers.tsx`
  - Uses `flattenOffers` from `src/models/offers.ts`.
  - Displays ready offers, Account Aggregator gated offers, and pending offers.
  - Continues polling in the background while `data.polling.shouldPoll === true`
    and updates the stored offers response as new offers arrive.
  - Does not gate display by `account_aggregator.lenders` membership.

- `src/app/aa-webview.tsx`
  - Opens Account Aggregator URL from the offers response.
  - On bridge exit, refreshes offers and returns to offers.
  - On bridge open-external, pushes `external-webview`.

- `src/app/offer-detail.tsx`
  - Calls API 3 through `getHostedOffer`.
  - Stores hosted offer response and moves stage to `HOSTED`.
  - API 3 response shape is not yet verified against live preprod.

- `src/app/hosted-webview.tsx`
  - Opens `hostedResponse.data.hosted_url`.
  - On bridge exit, moves to `IN_PROGRESS`.
  - On bridge open-external, pushes `external-webview`.

- `src/app/external-webview.tsx`
  - Opens external lender URLs requested by the bridge.
  - On web, uses fallback behavior because `react-native-webview` has no web
    implementation.

- `src/app/in-progress.tsx`
  - Terminal loan-in-progress status screen.

## Services

- `src/services/httpClient.ts`
  - Exports a single axios client.
  - Request interceptor sets `baseURL` from settings.
  - Request interceptor sets `Authorization: Bearer <bearerToken>`.
  - Verbose logging prints request/response details when enabled.

- `src/services/aarthikLabsApi.ts`
  - `startJourney(borrowerProviderId, body)`
    - `POST /api/v1/hybrid/personal-loan/borrowers/{borrowerProviderId}/journey`
    - Sends `Idempotency-Key` and `Content-Type: application/json`.
  - `pollOffers(borrowerProviderId, journeyId, correlationId)`
    - `GET /api/v1/hybrid/personal-loan/borrowers/{borrowerProviderId}/journey/offers`
    - Sends `journeyID` query param and `x-correlation-id`.
  - `getHostedOffer(borrowerProviderId, offerId, journeyId, correlationId)`
    - `GET /api/v1/hybrid/personal-loan/borrowers/{borrowerProviderId}/journey/offers/{offerId}/hosted`
    - Sends `journeyID` query param and `x-correlation-id`.

## API Contract Notes

- Upstream preprod base URL:
  `https://preprod.credit.ondc.aarthikbandhu.aarthiklabs.com`
- Current default base URL in `src/config/appConfig.ts` is
  `http://localhost:8010`, for web testing through the local CORS proxy.
- Native Android/iOS should use the upstream preprod URL, not PC localhost.
- `borrowerProviderId` is UUID-formatted. Use `generateBorrowerProviderId()` from
  `src/utils/uuid.ts`.
- `StartJourneyRequest.bureau` is optional and should be omitted by the UI.
- API 2 includes `data.polling` with `shouldPoll`, `lastPoll`, and `nextPoll`.
  Keep polling while `shouldPoll === true`; `offerSignals` is not used.
- Offer readiness is per offer:
  - ready: `status === "OFFER_RECEIVED"`, has `offerID`, and is not expired
  - AA gated: not ready and `consentHandleAvailable === true`
  - pending: not ready and not AA gated
- Money fields may be null, numeric strings, or strings with units.

## State Stores

- `src/state/authStore.ts`
  - Persists logged-in email.
  - Resolves per-email `borrowerProviderId`.
  - Migrates previously stored non-UUID borrower IDs to fresh UUIDs.

- `src/state/settingsStore.ts`
  - Persists base URL and verbose logging in AsyncStorage.
  - Persists bearer token through SecureStore, with web fallback.
  - Defaults come from `src/config/appConfig.ts`.

- `src/state/journeyStore.ts`
  - Persists stage, correlation ID, journey ID, offers response, selected offer
    ID, and hosted response.
  - `reset()` clears journey-specific storage and state.

## Models

- `src/models/borrower.ts`
  - Start journey request/response types.
  - `bureau?` remains typed but should not be sent by the form.

- `src/models/offers.ts`
  - API 2 response and offer flattening helpers.
  - `flattenOffers` is the canonical display classification.
  - `hasReadyOffers`, `shouldPollOffers`, and `getNextPollDelayMs` drive polling.

- `src/models/hosted.ts`
  - API 3 hosted offer types.
  - Treat as provisional until real API 3 response is verified.

- `src/models/bridge.ts`
  - WebView bridge event types.
  - Supported events: `aarthik-labs:open-external`, `aarthik-labs:exit`.
  - Supported version: `1`.

## WebView Layer

- `src/webview/bridge.ts`
  - Injects `window.AarthikLabs.postMessage(...)` before page scripts run.
  - Forwards messages to React Native WebView's `postMessage`.

- `src/webview/AarthikLabsWebView.tsx`
  - Wraps `react-native-webview`.
  - Parses bridge messages and calls `onBridgeEvent`.
  - On web, uses `WebViewFallback` because native WebView is unavailable.

- `src/webview/WebViewFallback.tsx`
  - Web-only fallback for links that cannot be embedded with native WebView.

## Storage

- `src/storage/keys.ts`
  - General AsyncStorage keys currently include colons.
  - SecureStore key is `settings.bearerToken`; SecureStore keys must match
    `^[\w.-]+$`, so do not use colons for secure keys.

- `src/storage/storage.ts`
  - AsyncStorage helpers for strings and JSON.
  - SecureStore helpers with web-safe fallback.

## Components

- `src/components/PrimaryButton.tsx`
  - Button component with Android Fabric text-measurement workaround.
  - For centered button text, keep `alignSelf: 'stretch'` and
    `textAlign: 'center'`; avoid `numberOfLines={1}`.

- `src/components/ScreenContainer.tsx`
  - Safe-area-aware screen wrapper.
  - Constrains content to a max-width column for web/wide screens.

- Other presentational controls:
  - `Checkbox.tsx`
  - `CollapsiblePanel.tsx`
  - `DetailRow.tsx`
  - `LabeledDatePicker.tsx`
  - `LabeledDropdown.tsx`
  - `LabeledInput.tsx`
  - `OfferCard.tsx`
  - `SectionTitle.tsx`

## Configuration And Constants

- `src/config/appConfig.ts`
  - `DEFAULT_BASE_URL`
  - `DEFAULT_API_KEY`
  - `AppConfigDefaults`
  - `JourneyStage`
  - Polling constants

- `src/constants/theme.ts`
  - Shared `Colors`, `Spacing`, and `Radius`.

- `app.json`
  - Expo application config.

- `eslint.config.js`
  - ESLint config using Expo's flat config.

## Scripts

- `scripts/dev-proxy.js`
  - Local CORS proxy for web testing.
  - Forwards localhost requests to preprod.
  - Logs request payloads and responses.
  - Masks Authorization unless `PROXY_LOG_AUTH=1`.

- `scripts/reset-project.js`
  - Expo starter reset helper. Avoid using unless explicitly requested.

## Assets

- App icons and starter Expo assets are under `assets/images/`.
- Tab icon PNGs are under `assets/images/tabIcons/`.
- Expo icon generation metadata is under `assets/expo.icon/`.

## Verification Checklist

For code changes:

```bash
npx tsc --noEmit
npm run lint
```

For API behavior:

- Native: call upstream directly from app settings.
- Web: run `npm run proxy`, set Base URL to `http://localhost:8010`, then read
  proxy logs.
- A structured upstream error envelope with `request_id` or `correlation_id`
  means the request reached a real endpoint.

For UI behavior:

- Web is useful for quick non-WebView checks.
- Native Android/iOS is authoritative, especially for WebViews and Fabric text
  measurement.

## Known Open Items

- API 3 hosted offer response shape remains unverified against live preprod.
- Full flow has been verified through API 1 and API 2; AA, hosted, and external
  WebView bridge flows still need live end-to-end exercise.
- `README.md` is still mostly the default Expo starter README. Prefer
  `AGENTS.md` and this index for project-specific context.
- `git status` may fail in this environment until the repository is configured
  as a safe directory for Git.
