import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

type Props = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  error?: string;
}

export function Checkbox({ label, value, onChange, error }: Props) {
  return (
    <View style={styles.container}>
      <Pressable style={styles.row} onPress={() => onChange(!value)}>
        <View style={[styles.box, value && styles.boxChecked]}>
          {value ? <Text style={styles.check}>✓</Text> : null}
        </View>
        <Text style={styles.label}>{label}</Text>
      </Pressable>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center' },
  box: {
    width: 22,
    height: 22,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  boxChecked: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  check: { color: '#fff', fontSize: 13, fontWeight: '700', textAlign: 'center', alignSelf: 'stretch' },
  label: { fontSize: 14, color: Colors.text, flex: 1 },
  errorText: { color: Colors.danger, fontSize: 12, marginTop: Spacing.xs, marginLeft: 30 },
});
