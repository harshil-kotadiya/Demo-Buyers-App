import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { LabeledInput } from '@/components/LabeledInput';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { Colors, Spacing } from '@/constants/theme';
import { useAuthStore } from '@/state/authStore';
import { useJourneyStore } from '@/state/journeyStore';
import { isValidEmail } from '@/utils/validators';

export default function LoginScreen() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const hydrateJourney = useJourneyStore((s) => s.hydrate);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!isValidEmail(email)) {
      setError('Enter a valid email address');
      return;
    }
    if (password.trim().length === 0) {
      setError('Enter any password (mock auth accepts anything)');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const borrowerProviderId = await login(email);
      await hydrateJourney(borrowerProviderId);
      router.replace('/');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer centered>
      <Text style={styles.title}>Aarthik Labs</Text>
      <Text style={styles.subtitle}>Hybrid ONDC Personal Loan — Test App</Text>

      <LabeledInput
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="john_doe@foobar.com"
      />
      <LabeledInput
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="anything works"
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <PrimaryButton title="Log in" onPress={handleLogin} loading={loading} />

      <Text style={styles.hint}>
        Mock authentication only. Real Aarthik Labs API calls begin after login.
      </Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '800', color: Colors.text, textAlign: 'center' },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  error: { color: Colors.danger, marginBottom: Spacing.md, textAlign: 'center' },
  hint: {
    marginTop: Spacing.lg,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
