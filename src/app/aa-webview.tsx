import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { Colors, Spacing } from '@/constants/theme';
import type { BridgeEvent } from '@/models/bridge';
import { useJourneyStore } from '@/state/journeyStore';
import { useSettingsStore } from '@/state/settingsStore';
import { AarthikLabsWebView } from '@/webview/AarthikLabsWebView';

function logAa(message: string, payload?: unknown) {
  if (!useSettingsStore.getState().verboseLogging) return;
  console.log(`[AarthikLabs:AA] ${message}`, payload ? JSON.stringify(payload, null, 2) : '');
}

export default function AccountAggregatorWebViewScreen() {
  const router = useRouter();
  const offersResponse = useJourneyStore((s) => s.offersResponse);
  const setStage = useJourneyStore((s) => s.setStage);

  const aaInfo = offersResponse?.data.account_aggregator;
  const [now] = useState(() => Date.now());
  const isExpired = aaInfo?.expires_at ? new Date(aaInfo.expires_at).getTime() < now : true;
  const [closing, setClosing] = useState(false);

  async function finishAaFlow() {
    logAa('AA flow finished, returning to offers with auto-refresh');
    setClosing(true);
    await setStage('OFFERS');
    router.replace({
      pathname: '/offers',
      params: { refresh: Date.now().toString() },
    });
  }

  function handleBridgeEvent(event: BridgeEvent) {
    logAa('bridge event received by AA screen', event);
    if (event.type === 'aarthik-labs:exit') {
      finishAaFlow();
      return;
    }
    if (event.type === 'aarthik-labs:open-external') {
      logAa('opening external WebView from AA event', event.payload);
      router.push({
        pathname: '/external-webview',
        params: { payload: JSON.stringify(event.payload), returnTo: 'aa' },
      });
    }
  }

  if (!aaInfo?.url || isExpired) {
    return (
      <ScreenContainer centered>
        <Text style={styles.title}>
          {aaInfo?.url ? 'This Account Aggregator link has expired' : 'No Account Aggregator link available'}
        </Text>
        <Text style={styles.message}>Go back and refresh offers to get a new link.</Text>
        <PrimaryButton title="Go Back" onPress={() => router.back()} />
      </ScreenContainer>
    );
  }

  if (closing) {
    return (
      <ScreenContainer centered>
        <Text style={styles.message}>Refreshing offers…</Text>
      </ScreenContainer>
    );
  }

  return <AarthikLabsWebView url={aaInfo.url} onBridgeEvent={handleBridgeEvent} />;
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  message: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
});
