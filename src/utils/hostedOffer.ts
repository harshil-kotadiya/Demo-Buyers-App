import type { HostedOfferResponse } from '@/models/hosted';

export function isHostedOfferExpired(response: HostedOfferResponse | null, now = Date.now()) {
  const expiresAt = response?.data.expires_at;
  if (!expiresAt) return true;

  const expiresAtMs = new Date(expiresAt).getTime();
  return Number.isNaN(expiresAtMs) || now > expiresAtMs;
}

export function isHostedOfferForOffer(response: HostedOfferResponse | null, offerId: string | null) {
  if (!response || !offerId) return false;
  return response.data.target_offer_id === offerId;
}
