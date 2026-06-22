export type Offer = {
  consentHandleAvailable: boolean;
  status: string; // OFFER_RECEIVED | OFFER_AWAITED | ...
  offerID: string | null;
  offerId?: string | null;
  ondcTransactionID: string;
  accepted?: boolean | string;
  expired?: boolean | string;
  amountPrincipal: string | null;
  interestRate: string | null;
  annualPercentageRate: string | null;
  installmentAmount: string | null; // may carry units, e.g. "17500 INR"
  offerTerm: string | null;
  processingFee: string | null;
  applicationFee: string | null; // may carry units, e.g. "1000 INR"
  offerValidity: string | null;
  ltvRatio: string | null;
  keyFactsStatementLink?: string;
}

export type LenderOffers = {
  minimumLoanAmount: string;
  maximumLoanAmount: string;
  offers: Offer[];
}

export type AccountAggregatorInfo = {
  url: string | null;
  expires_at: string | null;
  lenders: string[];
}

export type PollingInfo = {
  shouldPoll: boolean;
  lastPoll?: string;
  nextPoll?: string;
}

export type OffersResponse = {
  request_id?: string;
  correlation_id: string;
  data: {
    applicationID?: string;
    journeyID: string;
    status: string; // e.g. "OFFERED"
    lenders: Record<string, LenderOffers>;
    account_aggregator?: AccountAggregatorInfo;
    polling?: PollingInfo;
  };
  error: unknown | null;
}

export type OfferCategory = 'ready' | 'aa-gated' | 'pending';

export type FlattenedOffer = {
  lenderName: string;
  offer: Offer;
  offerId: string | null;
  category: OfferCategory;
  isReady: boolean;
  isAaGated: boolean;
}

function normalizeBoolean(value: boolean | string | null | undefined): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return false;
  return value.trim().toLowerCase() === 'true';
}

export function getOfferId(offer: Offer): string | null {
  return offer.offerID ?? offer.offerId ?? null;
}

// Classify every offer across all lenders:
//  - ready:    a selectable offer has arrived (has an id, not expired)
//  - aa-gated: still awaited, but connecting an Account Aggregator unlocks it
//              (consentHandleAvailable === true)
//  - pending:  still awaited and just being fetched (will arrive on a later poll)
// Note: gating is per-offer via consentHandleAvailable, NOT per-lender — a lender
// listed under account_aggregator can still have a ready offer that must show.
export function flattenOffers(response: OffersResponse | null): FlattenedOffer[] {
  if (!response) return [];
  const result: FlattenedOffer[] = [];
  for (const [lenderName, lenderData] of Object.entries(response.data.lenders ?? {})) {
    for (const offer of lenderData.offers ?? []) {
      const offerId = getOfferId(offer);
      const status = offer.status?.trim().toUpperCase();
      const expired = normalizeBoolean(offer.expired);
      const ready = !!offerId && status !== 'OFFER_AWAITED' && !expired;
      let category: OfferCategory;
      if (ready) category = 'ready';
      else if (offer.consentHandleAvailable) category = 'aa-gated';
      else category = 'pending';
      result.push({ lenderName, offer, offerId, category, isReady: ready, isAaGated: category === 'aa-gated' });
    }
  }
  return result;
}

// True once at least one selectable offer has arrived.
export function hasReadyOffers(response: OffersResponse | null): boolean {
  return flattenOffers(response).some((f) => f.isReady);
}

export function shouldPollOffers(response: OffersResponse | null): boolean {
  return response?.data.polling?.shouldPoll === true;
}

export function getPollingDelayMs(polling: PollingInfo | null | undefined, fallbackMs: number): number {
  const lastPollMs = polling?.lastPoll ? Date.parse(polling.lastPoll) : NaN;
  const nextPollMs = polling?.nextPoll ? Date.parse(polling.nextPoll) : NaN;
  const nowMs = Date.now();

  if (Number.isFinite(nextPollMs) && nextPollMs > nowMs) {
    return Math.max(1_000, nextPollMs - nowMs);
  }
  if (Number.isFinite(lastPollMs) && Number.isFinite(nextPollMs) && nextPollMs > lastPollMs) {
    return Math.max(1_000, nextPollMs - lastPollMs);
  }
  return fallbackMs;
}

export function getNextPollDelayMs(response: OffersResponse | null, fallbackMs: number): number {
  return getPollingDelayMs(response?.data.polling, fallbackMs);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object';
}

function parsePollingInfo(value: unknown): PollingInfo | null {
  if (!isRecord(value) || typeof value.shouldPoll !== 'boolean') return null;
  return {
    shouldPoll: value.shouldPoll,
    lastPoll: typeof value.lastPoll === 'string' ? value.lastPoll : undefined,
    nextPoll: typeof value.nextPoll === 'string' ? value.nextPoll : undefined,
  };
}

export function getRateLimitedPollingInfo(payload: unknown): PollingInfo | null {
  if (!isRecord(payload)) return null;
  const error = isRecord(payload.error) ? payload.error : null;
  if (error?.code !== 'OFFER_POLL_RATE_LIMITED') return null;

  const details = isRecord(error.details) ? error.details : null;
  const data = isRecord(payload.data) ? payload.data : null;
  return parsePollingInfo(details?.polling) ?? parsePollingInfo(data?.polling);
}
