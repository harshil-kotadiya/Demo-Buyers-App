import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { Colors, Spacing } from '@/constants/theme';
import type { JourneyStage } from '@/config/appConfig';
import { useAuthStore } from '@/state/authStore';
import { useJourneyStore } from '@/state/journeyStore';

const STAGE_ROUTE: Record<JourneyStage, string> = {
  FORM: '/form',
  POLLING: '/polling',
  OFFERS: '/offers',
  AA_PENDING: '/offers',
  HOSTED: '/offer-detail',
  IN_PROGRESS: '/in-progress',
};

const STAGE_LABEL: Record<JourneyStage, string> = {
  FORM: 'Borrower details form',
  POLLING: 'Fetching offers',
  OFFERS: 'Offers',
  AA_PENDING: 'Offers (more pending via Account Aggregator)',
  HOSTED: 'Offer detail / hosted handoff',
  IN_PROGRESS: 'Loan in progress',
};

export default function HomeScreen() {
  const router = useRouter();
  const email = useAuthStore((s) => s.email);
  const borrowerProviderId = useAuthStore((s) => s.borrowerProviderId);
  const logout = useAuthStore((s) => s.logout);
  const stage = useJourneyStore((s) => s.stage);
  const hydrateJourney = useJourneyStore((s) => s.hydrate);
  const resetJourney = useJourneyStore((s) => s.reset);

  const handleStartNew = async () => {
    await resetJourney();
    router.push('/form');
  };

  const handleResume = () => {
    if (stage) router.push(STAGE_ROUTE[stage] as never);
  };

  const handleLogout = async () => {
    await logout();
    await hydrateJourney(null);
    router.replace('/login');
  };

  return (
    <ScreenContainer>
      <Text style={styles.welcome}>Welcome, {email}</Text>
      <View style={styles.card}>
        <Text style={styles.cardLabel}>Borrower Provider ID</Text>
        <Text style={styles.cardValue}>{borrowerProviderId}</Text>
      </View>

      {stage ? (
        <View style={styles.resumeCard}>
          <Text style={styles.cardLabel}>In-progress journey</Text>
          <Text style={styles.cardValue}>{STAGE_LABEL[stage]}</Text>
          <View style={styles.spacer} />
          <PrimaryButton title="Continue" onPress={handleResume} />
        </View>
      ) : null}

      <View style={styles.spacer} />
      <PrimaryButton
        title={stage ? 'Start a New Application' : 'Start Application'}
        onPress={handleStartNew}
        variant={stage ? 'secondary' : 'primary'}
      />

      <View style={styles.spacer} />
      <PrimaryButton title="Settings" onPress={() => router.push('/settings')} variant="secondary" />

      <View style={styles.spacer} />
      <PrimaryButton title="Log out" onPress={handleLogout} variant="danger" />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  welcome: { fontSize: 20, fontWeight: '700', color: Colors.text, marginBottom: Spacing.md },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  resumeCard: {
    backgroundColor: '#EAF3FD',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primary,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  cardLabel: { fontSize: 12, color: Colors.textSecondary, marginBottom: Spacing.xs },
  cardValue: { fontSize: 14, fontWeight: '600', color: Colors.text },
  spacer: { height: Spacing.md },
});
