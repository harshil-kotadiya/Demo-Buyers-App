export const StorageKeys = {
  borrowerProviderIdPrefix: 'borrowerProviderId:', // + email
  loggedInUserEmail: 'auth:loggedInUserEmail',
  baseUrl: 'settings:baseUrl',
  verboseLogging: 'settings:verboseLogging',
  correlationId: 'journey:correlationId',
  journeyId: 'journey:journeyId',
  initialPolling: 'journey:initialPolling',
  journeyStage: 'journey:stage',
  offersResponse: 'journey:offersResponse',
  selectedOfferId: 'journey:selectedOfferId',
  hostedResponse: 'journey:hostedResponse',
  hostedRequestContext: 'journey:hostedRequestContext',
  statusRedirectPayload: 'journey:statusRedirectPayload',
} as const;

export const SecureStorageKeys = {
  bearerToken: 'settings.bearerToken',
} as const;
