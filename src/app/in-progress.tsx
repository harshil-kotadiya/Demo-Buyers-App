import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DetailRow } from '@/components/DetailRow';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { getHostedOffer } from '@/services/aarthikLabsApi';
import type { HostedOfferRequestContext } from '@/models/hosted';
import { useAuthStore } from '@/state/authStore';
import { useJourneyStore } from '@/state/journeyStore';

export default function InProgressScreen() {
  const router = useRouter();
  const borrowerProviderId = useAuthStore((s) => s.borrowerProviderId);
  const hostedResponse = useJourneyStore((s) => s.hostedResponse);
  const hostedRequestContext = useJourneyStore((s) => s.hostedRequestContext);
  const journeyId = useJourneyStore((s) => s.journeyId);
  const correlationId = useJourneyStore((s) => s.correlationId);
  const selectedOfferId = useJourneyStore((s) => s.selectedOfferId);
  const setHostedResponse = useJourneyStore((s) => s.setHostedResponse);
  const offer = hostedResponse?.data.journey.offer;
  const lender = hostedResponse?.data.journey.lender;

  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [statusError, setStatusError] = useState('');

  const offerId = selectedOfferId ?? hostedResponse?.data.target_offer_id ?? null;
  const refreshContext: HostedOfferRequestContext | null = hostedRequestContext ?? (
    borrowerProviderId && offerId && journeyId && correlationId
      ? { borrowerProviderId, offerId, journeyId, correlationId }
      : null
  );

  async function handleOpenLoanApplication() {
    if (!refreshContext) return;

    setRefreshingStatus(true);
    setStatusError('');

    try {
      const response = await getHostedOffer(
        refreshContext.borrowerProviderId,
        refreshContext.offerId,
        refreshContext.journeyId,
        refreshContext.correlationId,
      );
      if (response.error) {
        setStatusError(JSON.stringify(response.error));
        return;
      }
      await setHostedResponse(response, refreshContext);
      router.push('/hosted-webview');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setRefreshingStatus(false);
    }
  }

  return (
    <ScreenContainer centered>
      <View style={styles.iconCircle}>
        <Text style={styles.icon}>✓</Text>
      </View>
      <Text style={styles.title}>Your loan application is in progress</Text>
      <Text style={styles.subtitle}>
        Open the lender application whenever you want to check the latest status or manage the
        loan after disbursal.
      </Text>

      {offer && lender ? (
        <View style={styles.summaryCard}>
          <DetailRow label="Lender" value={lender.lender_name} />
          <DetailRow label="Amount" value={`₹${Number(offer.amountPrincipal).toLocaleString('en-IN')}`} />
          <DetailRow label="Term" value={offer.offerTerm} />
        </View>
      ) : null}

      <View style={styles.gap} />
      <PrimaryButton
        title="Check Loan Application Status"
        onPress={handleOpenLoanApplication}
        loading={refreshingStatus}
        disabled={!refreshContext}
      />
      {statusError ? (
        <Text style={styles.statusUnavailable}>{statusError}</Text>
      ) : null}
      {!refreshContext ? (
        <Text style={styles.statusUnavailable}>
          Status context is not available yet. Select an offer again to refresh the lender page.
        </Text>
      ) : null}
      <View style={styles.smallGap} />
      <PrimaryButton title="Back to Home" onPress={() => router.replace('/')} variant="secondary" />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  icon: { color: '#fff', fontSize: 32, fontWeight: '700', textAlign: 'center', alignSelf: 'stretch' },
  title: { fontSize: 19, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  summaryCard: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  gap: { height: Spacing.lg },
  smallGap: { height: Spacing.sm },
  statusUnavailable: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
});
