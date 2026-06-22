import { Linking, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { Colors, Spacing } from '@/constants/theme';

type Props = {
  url: string;
  // Optional "I've finished" action. WebView screens use this to advance the
  // journey on web, since the JS bridge can't message back from a separate tab.
  onContinue?: () => void;
  continueLabel?: string;
};

// Web fallback for screens that use react-native-webview, which has no web
// implementation (rendering <WebView> on web throws "does not support this
// platform"). On web we open the URL in a new browser tab instead and let the
// user manually continue.
export function WebViewFallback({ url, onContinue, continueLabel = "I've finished — continue" }: Props) {
  function openInNewTab() {
    const opener = (globalThis as { open?: (url?: string, target?: string, features?: string) => unknown }).open;
    if (typeof opener === 'function') {
      opener(url, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(url).catch(() => undefined);
    }
  }

  return (
    <ScreenContainer centered>
      <Text style={styles.title}>Continue in your browser</Text>
      <Text style={styles.message}>
        Embedded web views aren&apos;t available on the web build. Open this step in a new browser
        tab, complete it there, then come back here to continue.
      </Text>
      <PrimaryButton title="Open in new tab" onPress={openInNewTab} />
      {onContinue ? (
        <>
          <View style={styles.gap} />
          <PrimaryButton title={continueLabel} onPress={onContinue} variant="secondary" />
        </>
      ) : null}
      <Text style={styles.url} selectable>
        {url}
      </Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  message: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  gap: { height: Spacing.sm },
  url: { fontSize: 12, color: Colors.textSecondary, marginTop: Spacing.lg, textAlign: 'center' },
});
