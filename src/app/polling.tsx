import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { POLL_FALLBACK_INTERVAL_MS, POLL_MAX_ATTEMPTS } from '@/config/appConfig';
import { Colors, Spacing } from '@/constants/theme';
import { getPollingDelayMs } from '@/models/offers';
import { pollOffers } from '@/services/aarthikLabsApi';
import { useAuthStore } from '@/state/authStore';
import { useJourneyStore } from '@/state/journeyStore';

type Status = 'polling' | 'error' | 'timeout';

export default function PollingScreen() {
  const router = useRouter();
  const borrowerProviderId = useAuthStore((s) => s.borrowerProviderId);
  const journeyId = useJourneyStore((s) => s.journeyId);
  const correlationId = useJourneyStore((s) => s.correlationId);
  const initialPolling = useJourneyStore((s) => s.initialPolling);
  const setOffersResponse = useJourneyStore((s) => s.setOffersResponse);
  const setStage = useJourneyStore((s) => s.setStage);

  const [status, setStatus] = useState<Status>('polling');
  const [errorMessage, setErrorMessage] = useState('');
  const attemptRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    startPollingLoop();
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function scheduleNext(delayMs: number) {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(poll, delayMs);
  }

  function startPollingLoop() {
    attemptRef.current = 0;
    setStatus('polling');
    if (initialPolling?.shouldPoll) {
      scheduleNext(getPollingDelayMs(initialPolling, POLL_FALLBACK_INTERVAL_MS));
      return;
    }
    poll();
  }

  async function poll() {
    if (!mountedRef.current) return;
    if (!borrowerProviderId || !journeyId || !correlationId) {
      setStatus('error');
      setErrorMessage('Missing journey context. Please restart the application.');
      return;
    }

    attemptRef.current += 1;
    if (attemptRef.current > POLL_MAX_ATTEMPTS) {
      setStatus('timeout');
      return;
    }

    try {
      const response = await pollOffers(borrowerProviderId, journeyId, correlationId);
      if (!mountedRef.current) return;
      await setOffersResponse(response);

      if (response.error) {
        setStatus('error');
        setErrorMessage(JSON.stringify(response.error));
        return;
      }

      await setStage('OFFERS');
      router.replace('/offers');
    } catch (err) {
      if (!mountedRef.current) return;
      const message = err instanceof Error ? err.message : 'Unknown network error';
      setStatus('error');
      setErrorMessage(message);
    }
  }

  if (status === 'error') {
    return (
      <ScreenContainer centered>
        <Text style={styles.title}>Couldn&apos;t fetch offers</Text>
        <Text style={styles.message}>{errorMessage}</Text>
        <PrimaryButton title="Retry" onPress={startPollingLoop} />
      </ScreenContainer>
    );
  }

  if (status === 'timeout') {
    return (
      <ScreenContainer centered>
        <Text style={styles.title}>This is taking longer than expected</Text>
        <Text style={styles.message}>
          We&apos;ve been waiting a while for offers. You can keep waiting or try again.
        </Text>
        <PrimaryButton title="Retry" onPress={startPollingLoop} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer centered>
      <ActivityIndicator size="large" color={Colors.primary} />
      <Text style={styles.title}>Fetching offers…</Text>
      <Text style={styles.message}>This usually takes a few moments. Please don&apos;t close the app.</Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
  message: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
});
