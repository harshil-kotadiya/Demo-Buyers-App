import { Picker } from '@react-native-picker/picker';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

type Option = {
  label: string;
  value: string;
}

type Props = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  error?: string;
}

export function LabeledDropdown({ label, value, options, onChange, error }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.pickerWrap, error ? styles.inputError : null]}>
        <Picker
          selectedValue={value}
          onValueChange={(v) => onChange(String(v))}
          mode="dropdown"
          dropdownIconColor={Colors.text}
          style={styles.picker}
          itemStyle={styles.pickerItem}
        >
          <Picker.Item
            label="Select..."
            value=""
            color={Colors.textSecondary}
            style={styles.placeholderItem}
          />
          {options.map((opt) => (
            <Picker.Item
              key={opt.value}
              label={opt.label}
              value={opt.value}
              color={Colors.text}
              style={styles.pickerItem}
            />
          ))}
        </Picker>
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: Spacing.md },
  label: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginBottom: Spacing.xs },
  pickerWrap: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
    minHeight: 58,
  },
  picker: {
    height: 58,
    color: Colors.text,
    backgroundColor: Colors.surface,
  },
  pickerItem: {
    color: Colors.text,
    backgroundColor: Colors.surface,
    fontSize: 15,
    height: 58,
  },
  placeholderItem: {
    color: Colors.textSecondary,
    backgroundColor: Colors.surface,
    fontSize: 15,
    height: 58,
  },
  inputError: { borderColor: Colors.danger },
  errorText: { color: Colors.danger, fontSize: 12, marginTop: Spacing.xs },
});
