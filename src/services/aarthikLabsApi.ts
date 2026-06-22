import type { StartJourneyRequest, StartJourneyResponse } from '@/models/borrower';
import type { HostedOfferResponse } from '@/models/hosted';
import type { OffersResponse } from '@/models/offers';
import { generateIdempotencyKey } from '@/utils/uuid';

import { apiClient } from './httpClient';

export async function startJourney(
  borrowerProviderId: string,
  body: StartJourneyRequest,
): Promise<StartJourneyResponse> {
  const response = await apiClient.request<StartJourneyResponse>({
    method: 'POST',
    url: `/api/v1/hybrid/personal-loan/borrowers/${borrowerProviderId}/journey`,
    headers: {
      'Idempotency-Key': generateIdempotencyKey('start-attempt'),
      'Content-Type': 'application/json',
    },
    data: body,
  });
  return response.data;
}

export async function pollOffers(
  borrowerProviderId: string,
  journeyId: string,
  correlationId: string,
): Promise<OffersResponse> {
  const response = await apiClient.request<OffersResponse>({
    method: 'GET',
    url: `/api/v1/hybrid/personal-loan/borrowers/${borrowerProviderId}/journey/offers`,
    params: { journeyID: journeyId },
    headers: {
      'x-correlation-id': correlationId,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });
  return response.data;
}

export async function getHostedOffer(
  borrowerProviderId: string,
  offerId: string,
  journeyId: string,
  correlationId: string,
): Promise<HostedOfferResponse> {
  const response = await apiClient.request<HostedOfferResponse>({
    method: 'GET',
    url: `/api/v1/hybrid/personal-loan/borrowers/${borrowerProviderId}/journey/offers/${offerId}/hosted`,
    params: { journeyID: journeyId },
    headers: {
      'x-correlation-id': correlationId,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });
  return response.data;
}
