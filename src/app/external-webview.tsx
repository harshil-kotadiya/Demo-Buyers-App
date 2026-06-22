import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import WebView from 'react-native-webview';

import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { Colors, Spacing } from '@/constants/theme';
import type { OpenExternalPayload } from '@/models/bridge';
import { getExternalUrl } from '@/models/bridge';
import { WebViewFallback } from '@/webview/WebViewFallback';

function parsePayload(raw: string | string[] | undefined): OpenExternalPayload | null {
  if (!raw || Array.isArray(raw)) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && getExternalUrl(parsed as OpenExternalPayload)) {
      return parsed as OpenExternalPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export default function ExternalWebViewScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ payload?: string }>();
  const payload = parsePayload(params.payload);

  const [activeUrl, setActiveUrl] = useState(payload ? getExternalUrl(payload) : null);
  const [loadError, setLoadError] = useState(false);

  function handleDone() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (payload?.resume_url) {
      setActiveUrl(payload.resume_url);
      setLoadError(false);
      return;
    }
    router.replace('/');
  }

  if (!payload || !activeUrl) {
    return (
      <ScreenContainer centered>
        <Text style={styles.title}>This step couldn&apos;t be opened</Text>
        <Text style={styles.message}>
          The application didn&apos;t provide a valid external link. Go back and try again.
        </Text>
        <PrimaryButton title="Back to application" onPress={() => router.back()} />
      </ScreenContainer>
    );
  }

  return (
    <View style={styles.container}>
      {payload.title ? (
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{payload.title}</Text>
          {payload.step ? <Text style={styles.headerStep}>{payload.step}</Text> : null}
        </View>
      ) : null}

      {loadError ? (
        <ScreenContainer centered>
          <Text style={styles.title}>This page couldn&apos;t load</Text>
          <Text style={styles.message}>Check your connection and try again.</Text>
          <PrimaryButton
            title="Retry"
            onPress={() => {
              setLoadError(false);
            }}
          />
          <View style={styles.gap} />
          <PrimaryButton title="Back to application" onPress={handleDone} variant="secondary" />
        </ScreenContainer>
      ) : Platform.OS === 'web' ? (
        <WebViewFallback url={activeUrl} />
      ) : (
        <WebView source={{ uri: activeUrl }} onError={() => setLoadError(true)} style={styles.webview} />
      )}

      <View style={styles.footer}>
        <PrimaryButton title="Done / Back to application" onPress={handleDone} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  headerStep: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  webview: { flex: 1 },
  footer: { padding: Spacing.md, backgroundColor: Colors.surface, borderTopWidth: 1, borderTopColor: Colors.border },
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
