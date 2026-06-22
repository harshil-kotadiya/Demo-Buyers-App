import { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';

import { LabeledInput } from '@/components/LabeledInput';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { SectionTitle } from '@/components/SectionTitle';
import { Colors, Spacing } from '@/constants/theme';
import { useSettingsStore } from '@/state/settingsStore';

export default function SettingsScreen() {
  const { baseUrl, bearerToken, verboseLogging, setBaseUrl, setBearerToken, setVerboseLogging } =
    useSettingsStore();

  const [baseUrlInput, setBaseUrlInput] = useState(baseUrl);
  const [tokenInput, setTokenInput] = useState(bearerToken);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await setBaseUrl(baseUrlInput.trim());
      await setBearerToken(tokenInput.trim());
      Alert.alert('Saved', 'Settings updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <SectionTitle title="API Configuration" />
      <LabeledInput
        label="Base URL"
        value={baseUrlInput}
        onChangeText={setBaseUrlInput}
        autoCapitalize="none"
        placeholder="https://preprod.credit.ondc.aarthikbandhu.aarthiklabs.com"
      />
      <LabeledInput
        label="API Key"
        value={tokenInput}
        onChangeText={setTokenInput}
        autoCapitalize="none"
        secureTextEntry
        placeholder="Paste API key"
      />

      <SectionTitle title="Debug" />
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Verbose request/response logging</Text>
        <Switch value={verboseLogging} onValueChange={setVerboseLogging} />
      </View>

      <View style={styles.spacer} />
      <PrimaryButton title="Save Settings" onPress={handleSave} loading={saving} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  switchLabel: { fontSize: 15, color: Colors.text, flex: 1, marginRight: Spacing.md },
  spacer: { height: Spacing.lg },
});
