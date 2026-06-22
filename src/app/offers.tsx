import { isAxiosError } from 'axios';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { OfferCard } from '@/components/OfferCard';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { POLL_FALLBACK_INTERVAL_MS, POLL_MAX_ATTEMPTS } from '@/config/appConfig';
import { Colors, Spacing } from '@/constants/theme';
import {
  flattenOffers,
  getNextPollDelayMs,
  getPollingDelayMs,
  getRateLimitedPollingInfo,
  type PollingInfo,
  shouldPollOffers,
} from '@/models/offers';
import { pollOffers } from '@/services/aarthikLabsApi';
import { useAuthStore } from '@/state/authStore';
import { useJourneyStore } from '@/state/journeyStore';
import { useSettingsStore } from '@/state/settingsStore';

type RefreshMode = 'manual' | 'auto';

function getErrorPayload(err: unknown): unknown {
  return isAxiosError(err) ? err.response?.data : null;
}

export default function OffersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ refresh?: string }>();
  const borrowerProviderId = useAuthStore((s) => s.borrowerProviderId);
  const journeyId = useJourneyStore((s) => s.journeyId);
  const correlationId = useJourneyStore((s) => s.correlationId);
  const offersResponse = useJourneyStore((s) => s.offersResponse);
  const setOffersResponse = useJourneyStore((s) => s.setOffersResponse);
  const setSelectedOfferId = useJourneyStore((s) => s.setSelectedOfferId);
  const setStage = useJourneyStore((s) => s.setStage);

  const [refreshing, setRefreshing] = useState(false);
  const [autoRetryPolling, setAutoRetryPolling] = useState<PollingInfo | null>(null);
  const [now] = useState(() => Date.now());
  const lastAutoRefreshKeyRef = useRef<string | null>(null);
  const backgroundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backgroundAttemptsRef = useRef(0);

  const aaInfo = offersResponse?.data.account_aggregator;
  const flattened = useMemo(() => flattenOffers(offersResponse), [offersResponse]);
  const readyOffers = flattened.filter((f) => f.isReady);
  const aaGatedOffers = flattened.filter((f) => f.isAaGated);
  const pendingOffers = flattened.filter((f) => f.category === 'pending');

  const hasAaUrl = !!aaInfo?.url;
  const isAaExpired = aaInfo?.expires_at ? new Date(aaInfo.expires_at).getTime() < now : false;
  const canOpenAa = hasAaUrl && !isAaExpired;
  const shouldPollForMoreOffers = shouldPollOffers(offersResponse);

  useEffect(() => {
    if (!useSettingsStore.getState().verboseLogging) return;
    console.log(
      '[AarthikLabs:Offers] classified offers',
      JSON.stringify(
        {
          total: flattened.length,
          ready: readyOffers.length,
          aaGated: aaGatedOffers.length,
          pending: pendingOffers.length,
          offers: flattened.map((flatOffer) => ({
            lenderName: flatOffer.lenderName,
            offerId: flatOffer.offerId,
            status: flatOffer.offer.status,
            expired: flatOffer.offer.expired,
            category: flatOffer.category,
          })),
        },
        null,
        2,
      ),
    );
  }, [aaGatedOffers.length, flattened, pendingOffers.length, readyOffers.length]);

  const handleRefresh = useCallback(async (mode: RefreshMode = 'manual') => {
    if (!borrowerProviderId || !journeyId || !correlationId) return;
    setRefreshing(true);
    try {
      const response = await pollOffers(borrowerProviderId, journeyId, correlationId);
      await setOffersResponse(response);
    } catch (err) {
      const rateLimitedPolling = getRateLimitedPollingInfo(getErrorPayload(err));
      if (rateLimitedPolling) {
        if (mode === 'manual') {
          Alert.alert('More offers are being generated', 'Please refresh again after some time.');
        } else {
          setAutoRetryPolling(rateLimitedPolling);
        }
        return;
      }
      const message = err instanceof Error ? err.message : 'Unknown error';
      Alert.alert('Refresh failed', message);
    } finally {
      setRefreshing(false);
    }
  }, [borrowerProviderId, correlationId, journeyId, setOffersResponse]);

  useEffect(() => {
    if (!autoRetryPolling) return undefined;
    const timer = setTimeout(() => {
      setAutoRetryPolling(null);
      handleRefresh('auto');
    }, getPollingDelayMs(autoRetryPolling, POLL_FALLBACK_INTERVAL_MS));

    return () => {
      clearTimeout(timer);
    };
  }, [autoRetryPolling, handleRefresh]);

  useEffect(() => {
    if (backgroundTimerRef.current) {
      clearTimeout(backgroundTimerRef.current);
      backgroundTimerRef.current = null;
    }

    if (!shouldPollForMoreOffers || !borrowerProviderId || !journeyId || !correlationId) {
      backgroundAttemptsRef.current = 0;
      return undefined;
    }

    const activeBorrowerProviderId = borrowerProviderId;
    const activeJourneyId = journeyId;
    const activeCorrelationId = correlationId;
    let cancelled = false;

    async function pollInBackground() {
      if (cancelled) return;
      backgroundAttemptsRef.current += 1;
      if (backgroundAttemptsRef.current > POLL_MAX_ATTEMPTS) {
        return;
      }

      try {
        const response = await pollOffers(activeBorrowerProviderId, activeJourneyId, activeCorrelationId);
        if (cancelled) return;
        await setOffersResponse(response);

        if (shouldPollOffers(response)) {
          backgroundTimerRef.current = setTimeout(
            pollInBackground,
            getNextPollDelayMs(response, POLL_FALLBACK_INTERVAL_MS),
          );
          return;
        }

        backgroundAttemptsRef.current = 0;
      } catch (err) {
        if (cancelled) return;
        const rateLimitedPolling = getRateLimitedPollingInfo(getErrorPayload(err));
        if (rateLimitedPolling) {
          backgroundTimerRef.current = setTimeout(
            pollInBackground,
            getPollingDelayMs(rateLimitedPolling, POLL_FALLBACK_INTERVAL_MS),
          );
          return;
        }
        const message = err instanceof Error ? err.message : 'Unknown error';
        Alert.alert('Offer refresh failed', message);
      }
    }

    backgroundTimerRef.current = setTimeout(
      pollInBackground,
      getNextPollDelayMs(offersResponse, POLL_FALLBACK_INTERVAL_MS),
    );

    return () => {
      cancelled = true;
      if (backgroundTimerRef.current) {
        clearTimeout(backgroundTimerRef.current);
        backgroundTimerRef.current = null;
      }
    };
  }, [
    borrowerProviderId,
    correlationId,
    journeyId,
    offersResponse,
    setOffersResponse,
    shouldPollForMoreOffers,
  ]);

  useEffect(() => {
    if (!params.refresh || lastAutoRefreshKeyRef.current === params.refresh) return;
    lastAutoRefreshKeyRef.current = params.refresh;
    handleRefresh('auto');
  }, [handleRefresh, params.refresh]);

  function handleShowMoreOffers() {
    if (!aaInfo?.url) return;
    if (isAaExpired) {
      Alert.alert(
        'Link expired',
        'The Account Aggregator link has expired. Refresh to get a new one.',
        [{ text: 'Refresh', onPress: () => handleRefresh() }, { text: 'Cancel', style: 'cancel' }],
      );
      return;
    }
    setStage('AA_PENDING');
    router.push('/aa-webview');
  }

  async function handleSelectOffer(offerId: string | null) {
    if (!offerId) return;
    await setSelectedOfferId(offerId);
    router.push({
      pathname: '/offer-detail',
      params: { offerId },
    });
  }

  if (!offersResponse) {
    return (
      <ScreenContainer centered>
        <Text style={styles.emptyTitle}>No offers loaded</Text>
        <PrimaryButton title="Refresh" onPress={() => handleRefresh()} loading={refreshing} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <Text style={styles.heading}>Your Offers</Text>
      {shouldPollForMoreOffers ? (
        <Text style={styles.pollingNote}>Checking for more offers. This list will update automatically.</Text>
      ) : null}

      {readyOffers.length === 0 ? (
        <Text style={styles.emptyMessage}>No offers are ready yet.</Text>
      ) : (
        readyOffers.map((flatOffer, idx) => (
          <OfferCard
            key={`${flatOffer.lenderName}-${flatOffer.offerId ?? idx}`}
            flatOffer={flatOffer}
            onPress={() => handleSelectOffer(flatOffer.offerId)}
          />
        ))
      )}

      {aaGatedOffers.length > 0 && canOpenAa ? (
        <View style={styles.aaSection}>
          <Text style={styles.aaText}>
            {aaGatedOffers.length} more offer{aaGatedOffers.length > 1 ? 's' : ''} available after
            connecting your bank accounts via Account Aggregator.
          </Text>
          <PrimaryButton title="Show more offers" onPress={handleShowMoreOffers} variant="secondary" />
        </View>
      ) : null}

      {pendingOffers.length > 0 ? (
        <Text style={styles.pendingNote}>
          {pendingOffers.length} more offer{pendingOffers.length > 1 ? 's are' : ' is'} still being
          prepared — tap Refresh in a moment.
        </Text>
      ) : null}

      <View style={styles.spacer} />
      <PrimaryButton title="Refresh Offers" onPress={() => handleRefresh()} loading={refreshing} variant="secondary" />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 20, fontWeight: '700', color: Colors.text, marginBottom: Spacing.md },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: Colors.text, marginBottom: Spacing.md },
  emptyMessage: { fontSize: 14, color: Colors.textSecondary, marginBottom: Spacing.md },
  pollingNote: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: -Spacing.sm,
    marginBottom: Spacing.md,
  },
  aaSection: {
    backgroundColor: '#FFF8E6',
    borderWidth: 1,
    borderColor: Colors.warning,
    borderRadius: 12,
    padding: Spacing.md,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  aaText: { fontSize: 13, color: Colors.text, marginBottom: Spacing.md },
  pendingNote: { fontSize: 13, color: Colors.textSecondary, marginBottom: Spacing.md },
  spacer: { height: Spacing.md },
});
