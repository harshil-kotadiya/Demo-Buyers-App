import { create } from 'zustand';

import type { JourneyStage } from '@/config/appConfig';
import type { OpenExternalPayload } from '@/models/bridge';
import type { HostedOfferRequestContext, HostedOfferResponse } from '@/models/hosted';
import type { OffersResponse, PollingInfo } from '@/models/offers';
import { StorageKeys } from '@/storage/keys';
import { getItem, getJson, removeItem, setItem, setJson } from '@/storage/storage';

type JourneyState = {
  hydrated: boolean;
  ownerBorrowerProviderId: string | null;
  stage: JourneyStage | null;
  correlationId: string | null;
  journeyId: string | null;
  initialPolling: PollingInfo | null;
  offersResponse: OffersResponse | null;
  selectedOfferId: string | null;
  hostedResponse: HostedOfferResponse | null;
  hostedRequestContext: HostedOfferRequestContext | null;
  statusRedirectPayload: OpenExternalPayload | null;

  hydrate: (borrowerProviderId: string | null) => Promise<void>;
  startJourney: (correlationId: string, journeyId: string, initialPolling?: PollingInfo) => Promise<void>;
  setStage: (stage: JourneyStage) => Promise<void>;
  setOffersResponse: (response: OffersResponse) => Promise<void>;
  setSelectedOfferId: (offerId: string) => Promise<void>;
  setHostedResponse: (response: HostedOfferResponse, context?: HostedOfferRequestContext) => Promise<void>;
  setStatusRedirectPayload: (payload: OpenExternalPayload) => Promise<void>;
  reset: () => Promise<void>;
}

function scopedJourneyKey(borrowerProviderId: string, key: string) {
  return `${key}:${borrowerProviderId}`;
}

function emptyJourneyState() {
  return {
    stage: null,
    correlationId: null,
    journeyId: null,
    initialPolling: null,
    offersResponse: null,
    selectedOfferId: null,
    hostedResponse: null,
    hostedRequestContext: null,
    statusRedirectPayload: null,
  };
}

function getOwnerOrThrow(ownerBorrowerProviderId: string | null) {
  if (!ownerBorrowerProviderId) {
    throw new Error('Journey store is not scoped to a borrowerProviderId.');
  }
  return ownerBorrowerProviderId;
}

export const useJourneyStore = create<JourneyState>((set, get) => ({
  hydrated: false,
  ownerBorrowerProviderId: null,
  stage: null,
  correlationId: null,
  journeyId: null,
  initialPolling: null,
  offersResponse: null,
  selectedOfferId: null,
  hostedResponse: null,
  hostedRequestContext: null,
  statusRedirectPayload: null,

  hydrate: async (borrowerProviderId: string | null) => {
    if (!borrowerProviderId) {
      set({ hydrated: true, ownerBorrowerProviderId: null, ...emptyJourneyState() });
      return;
    }

    const [
      stage,
      correlationId,
      journeyId,
      initialPolling,
      offersResponse,
      selectedOfferId,
      hostedResponse,
      hostedRequestContext,
      statusRedirectPayload,
    ] =
      await Promise.all([
        getItem(scopedJourneyKey(borrowerProviderId, StorageKeys.journeyStage)),
        getItem(scopedJourneyKey(borrowerProviderId, StorageKeys.correlationId)),
        getItem(scopedJourneyKey(borrowerProviderId, StorageKeys.journeyId)),
        getJson<PollingInfo>(scopedJourneyKey(borrowerProviderId, StorageKeys.initialPolling)),
        getJson<OffersResponse>(scopedJourneyKey(borrowerProviderId, StorageKeys.offersResponse)),
        getItem(scopedJourneyKey(borrowerProviderId, StorageKeys.selectedOfferId)),
        getJson<HostedOfferResponse>(scopedJourneyKey(borrowerProviderId, StorageKeys.hostedResponse)),
        getJson<HostedOfferRequestContext>(scopedJourneyKey(borrowerProviderId, StorageKeys.hostedRequestContext)),
        getJson<OpenExternalPayload>(scopedJourneyKey(borrowerProviderId, StorageKeys.statusRedirectPayload)),
      ]);
    set({
      hydrated: true,
      ownerBorrowerProviderId: borrowerProviderId,
      stage: (stage as JourneyStage) ?? null,
      correlationId,
      journeyId,
      initialPolling,
      offersResponse,
      selectedOfferId,
      hostedResponse,
      hostedRequestContext,
      statusRedirectPayload,
    });
  },

  startJourney: async (correlationId: string, journeyId: string, initialPolling?: PollingInfo) => {
    const owner = getOwnerOrThrow(get().ownerBorrowerProviderId);
    await Promise.all([
      setItem(scopedJourneyKey(owner, StorageKeys.correlationId), correlationId),
      setItem(scopedJourneyKey(owner, StorageKeys.journeyId), journeyId),
      initialPolling
        ? setJson(scopedJourneyKey(owner, StorageKeys.initialPolling), initialPolling)
        : removeItem(scopedJourneyKey(owner, StorageKeys.initialPolling)),
      setItem(scopedJourneyKey(owner, StorageKeys.journeyStage), 'POLLING'),
    ]);
    set({ correlationId, journeyId, initialPolling: initialPolling ?? null, stage: 'POLLING' });
  },

  setStage: async (stage: JourneyStage) => {
    const owner = getOwnerOrThrow(get().ownerBorrowerProviderId);
    await setItem(scopedJourneyKey(owner, StorageKeys.journeyStage), stage);
    set({ stage });
  },

  setOffersResponse: async (response: OffersResponse) => {
    const owner = getOwnerOrThrow(get().ownerBorrowerProviderId);
    await setJson(scopedJourneyKey(owner, StorageKeys.offersResponse), response);
    set({ offersResponse: response });
  },

  setSelectedOfferId: async (offerId: string) => {
    const owner = getOwnerOrThrow(get().ownerBorrowerProviderId);
    await setItem(scopedJourneyKey(owner, StorageKeys.selectedOfferId), offerId);
    set({ selectedOfferId: offerId });
  },

  setHostedResponse: async (response: HostedOfferResponse, context?: HostedOfferRequestContext) => {
    const owner = getOwnerOrThrow(get().ownerBorrowerProviderId);
    await Promise.all([
      setJson(scopedJourneyKey(owner, StorageKeys.hostedResponse), response),
      context
        ? setJson(scopedJourneyKey(owner, StorageKeys.hostedRequestContext), context)
        : Promise.resolve(),
    ]);
    set({ hostedResponse: response, hostedRequestContext: context ?? get().hostedRequestContext });
  },

  setStatusRedirectPayload: async (payload: OpenExternalPayload) => {
    const owner = getOwnerOrThrow(get().ownerBorrowerProviderId);
    await setJson(scopedJourneyKey(owner, StorageKeys.statusRedirectPayload), payload);
    set({ statusRedirectPayload: payload });
  },

  reset: async () => {
    const owner = get().ownerBorrowerProviderId;
    if (!owner) {
      set(emptyJourneyState());
      return;
    }

    await Promise.all([
      removeItem(scopedJourneyKey(owner, StorageKeys.correlationId)),
      removeItem(scopedJourneyKey(owner, StorageKeys.journeyId)),
      removeItem(scopedJourneyKey(owner, StorageKeys.initialPolling)),
      removeItem(scopedJourneyKey(owner, StorageKeys.journeyStage)),
      removeItem(scopedJourneyKey(owner, StorageKeys.offersResponse)),
      removeItem(scopedJourneyKey(owner, StorageKeys.selectedOfferId)),
      removeItem(scopedJourneyKey(owner, StorageKeys.hostedResponse)),
      removeItem(scopedJourneyKey(owner, StorageKeys.hostedRequestContext)),
      removeItem(scopedJourneyKey(owner, StorageKeys.statusRedirectPayload)),
    ]);
    set(emptyJourneyState());
  },
}));
