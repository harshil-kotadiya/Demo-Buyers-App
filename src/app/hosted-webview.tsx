import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { getHostedOffer } from '@/services/aarthikLabsApi';
import type { BridgeEvent } from '@/models/bridge';
import { isStatusRedirectPayload } from '@/models/bridge';
import type { HostedOfferRequestContext } from '@/models/hosted';
import { useAuthStore } from '@/state/authStore';
import { useJourneyStore } from '@/state/journeyStore';
import { useSettingsStore } from '@/state/settingsStore';
import { isHostedOfferExpired } from '@/utils/hostedOffer';
import { AarthikLabsWebView } from '@/webview/AarthikLabsWebView';

function logHosted(message: string, payload?: unknown) {
  if (!useSettingsStore.getState().verboseLogging) return;
  console.log(`[AarthikLabs:Hosted] ${message}`, payload ? JSON.stringify(payload, null, 2) : '');
}

export default function HostedWebViewScreen() {
  const router = useRouter();
  const borrowerProviderId = useAuthStore((s) => s.borrowerProviderId);
  const hostedResponse = useJourneyStore((s) => s.hostedResponse);
  const hostedRequestContext = useJourneyStore((s) => s.hostedRequestContext);
  const journeyId = useJourneyStore((s) => s.journeyId);
  const correlationId = useJourneyStore((s) => s.correlationId);
  const selectedOfferId = useJourneyStore((s) => s.selectedOfferId);
  const setHostedResponse = useJourneyStore((s) => s.setHostedResponse);
  const setStage = useJourneyStore((s) => s.setStage);
  const setStatusRedirectPayload = useJourneyStore((s) => s.setStatusRedirectPayload);

  const [checkingUrl, setCheckingUrl] = useState(true);
  const [refreshError, setRefreshError] = useState('');

  const refreshContext = useMemo<HostedOfferRequestContext | null>(() => {
    if (hostedRequestContext) return hostedRequestContext;

    const offerId = selectedOfferId ?? hostedResponse?.data.target_offer_id;
    if (!borrowerProviderId || !journeyId || !correlationId || !offerId) return null;

    return { borrowerProviderId, offerId, journeyId, correlationId };
  }, [borrowerProviderId, correlationId, hostedRequestContext, hostedResponse?.data.target_offer_id, journeyId, selectedOfferId]);

  const hostedUrl = hostedResponse && !isHostedOfferExpired(hostedResponse) ? hostedResponse.data.hosted_url : null;

  async function refreshHostedUrl() {
    setCheckingUrl(true);
    setRefreshError('');

    if (!hostedResponse) {
      setCheckingUrl(false);
      return;
    }

    if (!isHostedOfferExpired(hostedResponse)) {
      setCheckingUrl(false);
      return;
    }

    if (!refreshContext) {
      setRefreshError('Missing journey context. Please go back and select the offer again.');
      setCheckingUrl(false);
      return;
    }

    try {
      logHosted('hosted URL expired, refreshing via API 3', {
        offerId: refreshContext.offerId,
        expiresAt: hostedResponse.data.expires_at,
      });
      const response = await getHostedOffer(
        refreshContext.borrowerProviderId,
        refreshContext.offerId,
        refreshContext.journeyId,
        refreshContext.correlationId,
      );
      if (response.error) {
        setRefreshError(JSON.stringify(response.error));
        return;
      }
      await setHostedResponse(response, refreshContext);
    } catch (err) {
      setRefreshError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setCheckingUrl(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional refresh-on-mount with loading/error state
    refreshHostedUrl();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleBridgeEvent(event: BridgeEvent) {
    logHosted('bridge event received by hosted screen', event);
    if (event.type === 'aarthik-labs:exit') {
      logHosted('hosted flow finished, routing to in-progress');
      await setStage('IN_PROGRESS');
      router.replace('/in-progress');
      return;
    }
    if (event.type === 'aarthik-labs:open-external') {
      if (isStatusRedirectPayload(event.payload)) {
        logHosted('saving loan status redirect payload', event.payload);
        await setStatusRedirectPayload(event.payload);
      }
      logHosted('opening external WebView from hosted event', event.payload);
      router.push({
        pathname: '/external-webview',
        params: { payload: JSON.stringify(event.payload), returnTo: 'hosted' },
      });
    }
  }

  if (checkingUrl) {
    return (
      <ScreenContainer centered>
        <Text>Refreshing lender page...</Text>
      </ScreenContainer>
    );
  }

  if (refreshError || !hostedUrl) {
    return (
      <ScreenContainer centered>
        <Text>{refreshError || 'No hosted URL available. Please go back and select an offer again.'}</Text>
        <PrimaryButton title="Retry" onPress={refreshHostedUrl} />
        <PrimaryButton title="Go Back" onPress={() => router.back()} />
      </ScreenContainer>
    );
  }

  return <AarthikLabsWebView url={hostedUrl} onBridgeEvent={handleBridgeEvent} />;
}
