import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';

import { DetailRow } from '@/components/DetailRow';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { SectionTitle } from '@/components/SectionTitle';
import { Colors, Spacing } from '@/constants/theme';
import { getHostedOffer } from '@/services/aarthikLabsApi';
import { useAuthStore } from '@/state/authStore';
import { useJourneyStore } from '@/state/journeyStore';
import { isHostedOfferExpired, isHostedOfferForOffer } from '@/utils/hostedOffer';

export default function OfferDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ offerId?: string }>();
  const borrowerProviderId = useAuthStore((s) => s.borrowerProviderId);
  const journeyId = useJourneyStore((s) => s.journeyId);
  const correlationId = useJourneyStore((s) => s.correlationId);
  const selectedOfferId = useJourneyStore((s) => s.selectedOfferId);
  const offerId = params.offerId ?? selectedOfferId;
  const hostedResponse = useJourneyStore((s) => s.hostedResponse);
  const setHostedResponse = useJourneyStore((s) => s.setHostedResponse);
  const setStage = useJourneyStore((s) => s.setStage);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function startLoad() {
    setLoading(true);
    setError('');
    load();
  }

  async function load() {
    if (!borrowerProviderId || !journeyId || !correlationId || !offerId) {
      setError('Missing journey context. Please restart the application.');
      setLoading(false);
      return;
    }
    try {
      if (isHostedOfferForOffer(hostedResponse, offerId) && !isHostedOfferExpired(hostedResponse)) {
        await setStage('HOSTED');
        return;
      }

      const response = await getHostedOffer(borrowerProviderId, offerId, journeyId, correlationId);
      if (response.error) {
        setError(JSON.stringify(response.error));
        return;
      }
      await setHostedResponse(response, { borrowerProviderId, offerId, journeyId, correlationId });
      await setStage('HOSTED');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional fetch-on-mount with loading/error state
    startLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <ScreenContainer centered>
        <Text style={styles.message}>Loading offer details…</Text>
      </ScreenContainer>
    );
  }

  if (error || !hostedResponse) {
    return (
      <ScreenContainer centered>
        <Text style={styles.title}>Couldn&apos;t load offer details</Text>
        <Text style={styles.message}>{error}</Text>
        <PrimaryButton title="Retry" onPress={startLoad} />
      </ScreenContainer>
    );
  }

  const { journey, hosted_url } = hostedResponse.data;
  const { offer, lender } = journey;

  function openLink(url?: string) {
    if (!url) return;
    Linking.openURL(url).catch(() => {
      // ignore - nothing actionable if the OS can't open it
    });
  }

  return (
    <ScreenContainer>
      <Text style={styles.heading}>{lender.lender_name}</Text>

      <SectionTitle title="Offer" />
      <DetailRow label="Principal" value={`₹${Number(offer.amountPrincipal).toLocaleString('en-IN')}`} />
      <DetailRow
        label="Total Interest Payable"
        value={`₹${Number(offer.amountTotalInterestPayable).toLocaleString('en-IN')}`}
      />
      <DetailRow
        label="Net Disbursed Amount"
        value={`₹${Number(offer.amountNetDisbursedAmount).toLocaleString('en-IN')}`}
      />
      <DetailRow label="Term" value={offer.offerTerm} />
      <DetailRow label="Interest Rate" value={`${offer.interestRate}% (${offer.interestType})`} />
      <DetailRow label="APR" value={`${offer.annualPercentageRate}%`} />
      <DetailRow label="Number of Installments" value={offer.numberOfInstallments} />
      <DetailRow label="Cool-off Period" value={offer.coolOffPeriod} />
      <DetailRow label="Processing Fees" value={`₹${offer.processingFees}`} />

      <SectionTitle title="Documents" />
      <PrimaryButton
        title="Terms & Conditions"
        onPress={() => openLink(offer.termsAndConditionsLink)}
        variant="secondary"
      />
      <Text style={styles.gap} />
      <PrimaryButton
        title="Key Facts Statement"
        onPress={() => openLink(offer.keyFactsStatementLink)}
        variant="secondary"
      />

      <SectionTitle title="Lender" />
      {lender.lender_gro_name ? <DetailRow label="Grievance Officer" value={lender.lender_gro_name} /> : null}
      {lender.lender_gro_email ? <DetailRow label="GRO Email" value={lender.lender_gro_email} /> : null}
      {lender.lender_customer_support_email ? (
        <DetailRow label="Customer Support" value={lender.lender_customer_support_email} />
      ) : null}

      <Text style={styles.gap} />
      <PrimaryButton
        title="Continue with offer"
        onPress={() => router.push('/hosted-webview')}
        disabled={!hosted_url}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 20, fontWeight: '700', color: Colors.text, marginBottom: Spacing.sm },
  title: { fontSize: 16, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  message: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  gap: { height: Spacing.sm },
});
