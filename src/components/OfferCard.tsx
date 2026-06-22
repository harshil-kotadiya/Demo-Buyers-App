import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
import type { FlattenedOffer } from '@/models/offers';

type Props = {
  flatOffer: FlattenedOffer;
  onPress?: () => void;
}

// Format a money-ish field. Pure numeric strings ("88460.00") are rendered as
// "₹88,460"; values that already carry units ("17500 INR") are shown as-is.
function formatAmount(value: string | null | undefined): string | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? `₹${n.toLocaleString('en-IN')}` : value;
}

export function OfferCard({ flatOffer, onPress }: Props) {
  const { lenderName, offer } = flatOffer;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={styles.headerRow}>
        <Text style={styles.lenderName}>{lenderName}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.amount}>{formatAmount(offer.amountPrincipal) ?? '—'}</Text>
        {offer.interestRate ? <Text style={styles.rate}>{offer.interestRate}% p.a.</Text> : null}
      </View>

      <View style={styles.detailGrid}>
        {offer.offerTerm ? <DetailItem label="Term" value={offer.offerTerm} /> : null}
        {offer.annualPercentageRate ? (
          <DetailItem label="APR" value={`${offer.annualPercentageRate}%`} />
        ) : null}
        {offer.installmentAmount ? (
          <DetailItem label="Installment" value={formatAmount(offer.installmentAmount) ?? offer.installmentAmount} />
        ) : null}
        {offer.processingFee ? (
          <DetailItem label="Processing Fee" value={formatAmount(offer.processingFee) ?? offer.processingFee} />
        ) : null}
        {offer.applicationFee ? (
          <DetailItem label="Application Fee" value={formatAmount(offer.applicationFee) ?? offer.applicationFee} />
        ) : null}
        {offer.offerValidity ? <DetailItem label="Valid for" value={offer.offerValidity} /> : null}
      </View>
    </Pressable>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailItem}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  cardPressed: { opacity: 0.85 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  lenderName: { fontSize: 16, fontWeight: '700', color: Colors.text },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  amount: {
    flex: 1,
    flexShrink: 1,
    fontSize: 22,
    fontWeight: '700',
    color: Colors.primary,
  },
  rate: {
    flexShrink: 0,
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    marginTop: 3,
  },
  detailGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  detailItem: { minWidth: '40%' },
  detailLabel: { fontSize: 11, color: Colors.textSecondary },
  detailValue: { fontSize: 14, fontWeight: '600', color: Colors.text },
});
