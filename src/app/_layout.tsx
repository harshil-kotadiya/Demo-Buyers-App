import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { useAuthStore } from '@/state/authStore';
import { useJourneyStore } from '@/state/journeyStore';
import { useSettingsStore } from '@/state/settingsStore';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const hydrateAuth = useAuthStore((s) => s.hydrate);
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const hydrateJourney = useJourneyStore((s) => s.hydrate);

  useEffect(() => {
    async function hydrateApp() {
      await Promise.all([hydrateAuth(), hydrateSettings()]);
      await hydrateJourney(useAuthStore.getState().borrowerProviderId);
      setReady(true);
    }

    hydrateApp();
  }, [hydrateAuth, hydrateSettings, hydrateJourney]);

  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <Stack>
        <Stack.Protected guard={!isLoggedIn}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
        </Stack.Protected>

        <Stack.Protected guard={isLoggedIn}>
          <Stack.Screen name="index" options={{ title: 'Aarthik Labs' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="form" options={{ title: 'Borrower Details' }} />
          <Stack.Screen
            name="polling"
            options={{ title: 'Fetching Offers', headerBackVisible: false, gestureEnabled: false }}
          />
          <Stack.Screen name="offers" options={{ title: 'Offers' }} />
          <Stack.Screen name="aa-webview" options={{ title: 'Account Aggregator' }} />
          <Stack.Screen name="offer-detail" options={{ title: 'Offer Details' }} />
          <Stack.Screen
            name="hosted-webview"
            options={{ title: 'Complete Application', headerBackVisible: false }}
          />
          <Stack.Screen name="external-webview" options={{ title: 'Lender Step' }} />
          <Stack.Screen
            name="in-progress"
            options={{ title: 'Application Status', headerBackVisible: false, gestureEnabled: false }}
          />
        </Stack.Protected>
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background },
});
