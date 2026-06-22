export const DEFAULT_BASE_URL = process.env.EXPO_PUBLIC_AARTHIK_BASE_URL?.trim() ?? '';

// Sent as `Authorization: Bearer <key>` by the request interceptor in
// src/services/httpClient.ts. Can be overridden at runtime from Settings.
// EXPO_PUBLIC_* values are embedded in the app bundle, so do not use private
// production secrets here.
export const DEFAULT_API_KEY = process.env.EXPO_PUBLIC_AARTHIK_API_KEY?.trim() ?? '';

export const AppConfigDefaults = {
  baseUrl: DEFAULT_BASE_URL,
  bearerToken: DEFAULT_API_KEY,
  verboseLogging: true,
};

export type JourneyStage =
  | "FORM"
  | "POLLING"
  | "OFFERS"
  | "AA_PENDING"
  | "HOSTED"
  | "IN_PROGRESS";

export const POLL_FALLBACK_INTERVAL_MS = 10_000;
export const POLL_MAX_ATTEMPTS = 60; // ~10 min safeguard at the fallback interval
