import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Spacing } from '@/constants/theme';

type Props = {
  children: ReactNode;
  scroll?: boolean;
  centered?: boolean;
}

export function ScreenContainer({ children, scroll = true, centered = false }: Props) {
  const column = <View style={[styles.column, centered && styles.columnCentered]}>{children}</View>;

  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, centered && styles.verticalCenter]}
      keyboardShouldPersistTaps="handled"
    >
      {column}
    </ScrollView>
  ) : (
    <View style={[styles.flexContent, centered && styles.verticalCenter]}>{column}</View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const MAX_CONTENT_WIDTH = 480;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  // Outer scroll/flex area centers the content column horizontally so the app
  // reads as a centered column on wide screens (web/tablet) and full-width on phones.
  flexContent: { flex: 1, padding: Spacing.md, alignItems: 'center' },
  scrollContent: { flexGrow: 1, padding: Spacing.md, paddingBottom: Spacing.xl, alignItems: 'center' },
  verticalCenter: { justifyContent: 'center' },
  column: { width: '100%', maxWidth: MAX_CONTENT_WIDTH },
  columnCentered: { flexGrow: 0 },
});
