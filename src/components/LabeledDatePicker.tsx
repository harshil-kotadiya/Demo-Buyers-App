import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatDateIso } from '@/utils/validators';

type Props = {
  label: string;
  valueIso: string;
  onChange: (isoDate: string) => void;
  error?: string;
}

export function LabeledDatePicker({ label, valueIso, onChange, error }: Props) {
  const [showPicker, setShowPicker] = useState(false);
  const dateValue = valueIso ? new Date(valueIso) : new Date(1990, 0, 1);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        style={[styles.input, error ? styles.inputError : null]}
        onPress={() => setShowPicker(true)}
      >
        <Text style={valueIso ? styles.valueText : styles.placeholderText}>
          {valueIso || 'YYYY-MM-DD'}
        </Text>
      </Pressable>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {showPicker ? (
        <DateTimePicker
          value={dateValue}
          mode="date"
          maximumDate={new Date()}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_event, selectedDate) => {
            setShowPicker(Platform.OS === 'ios');
            if (selectedDate) onChange(formatDateIso(selectedDate));
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: Spacing.md },
  label: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginBottom: Spacing.xs },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    backgroundColor: Colors.surface,
  },
  inputError: { borderColor: Colors.danger },
  valueText: { fontSize: 15, color: Colors.text },
  placeholderText: { fontSize: 15, color: Colors.textSecondary },
  errorText: { color: Colors.danger, fontSize: 12, marginTop: Spacing.xs },
});
