import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CheckCircle2, CreditCard, Smartphone } from 'lucide-react-native';
import { api } from '../api';
import { Screen, useIsTablet } from '../components/Screen';
import { AnimatedNumber, Button, Card, Divider, FadeIn, PressableScale, Row, Stat, T } from '../components/ui';
import { toast } from '../hooks';
import type { RootProps } from '../navigation/types';
import { colors, radius, spacing } from '../theme';
import type { PaymentMethod } from '../types';
import { money, round2 } from '../utils/format';

const METHODS: { value: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { value: 'CASH', label: 'Cash', icon: Banknote },
  { value: 'CARD', label: 'Card', icon: CreditCard },
  { value: 'MOBILE', label: 'Mobile', icon: Smartphone },
];

export default function PaymentScreen({ route, navigation }: RootProps<'Payment'>) {
  const { orderId } = route.params;
  const isTablet = useIsTablet();
  const qc = useQueryClient();
  const { data: order, isLoading } = useQuery({ queryKey: ['order', orderId], queryFn: () => api.order(orderId) });
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [amountStr, setAmountStr] = useState<string | null>(null);
  const [tenderedStr, setTenderedStr] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);

  const due = order ? round2(Number(order.total) - Number(order.paidAmount)) : 0;
  const amount = amountStr === null ? due : Number(amountStr.replace(',', '.')) || 0;
  const tendered = method === 'CASH' ? Number(tenderedStr.replace(',', '.')) || 0 : amount;
  const change = method === 'CASH' ? Math.max(0, round2(tendered - amount)) : 0;
  const isPartial = amount > 0 && amount < due;

  const quick = useMemo(() => {
    if (!amount) {
      return [];
    }
    const set = new Set<number>([round2(amount)]);
    [1, 5, 10, 20, 50, 100].forEach(step => {
      const v = Math.ceil(amount / step) * step;
      if (v > amount) {
        set.add(v);
      }
    });
    return Array.from(set).sort((a, b) => a - b).slice(0, 6);
  }, [amount]);

  const pay = async () => {
    if (!order) {
      return;
    }
    if (amount <= 0) {
      toast.error('Enter an amount');
      return;
    }
    if (amount > due + 0.001) {
      toast.error('Amount exceeds balance due', `Due: ${money(due)}`);
      return;
    }
    if (method === 'CASH' && tenderedStr && tendered < amount) {
      toast.error('Tendered is less than amount');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.addPayment(order.id, {
        amount: round2(amount),
        method,
        tendered: method === 'CASH' ? round2(tenderedStr ? tendered : amount) : undefined,
        reference: reference.trim() || undefined,
      });
      qc.setQueryData(['order', order.id], updated);
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['tables'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      if (updated.paymentStatus === 'PAID') {
        toast.success('Payment complete', change > 0 ? `Change due: ${money(change)}` : undefined);
        navigation.replace('Receipt', { orderId: order.id });
      } else {
        toast.success('Partial payment recorded', `Remaining: ${money(Number(updated.total) - Number(updated.paidAmount))}`);
        setAmountStr(null);
        setTenderedStr('');
        setReference('');
      }
    } catch (e) {
      toast.apiError(e, 'Payment failed');
    } finally {
      setSaving(false);
    }
  };

  if (isLoading || !order) {
    return (
      <Screen title="Payment" back>
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      </Screen>
    );
  }

  if (order.paymentStatus === 'PAID') {
    return (
      <Screen title="Payment" back>
        <View style={styles.paidWrap}>
          <CheckCircle2 size={56} color={colors.success} />
          <T variant="h2">Order already paid</T>
          <Button title="View receipt" onPress={() => navigation.replace('Receipt', { orderId })} />
        </View>
      </Screen>
    );
  }

  const summary = (
    <Card>
      <T variant="label">Order #{order.orderNumber}</T>
      <T variant="muted" style={styles.mb}>
        {order.table?.name ? `${order.table.name} · ` : ''}{order.items.filter(i => i.status !== 'CANCELLED').length} items
      </T>
      {order.items
        .filter(i => i.status !== 'CANCELLED')
        .map(i => (
          <Row between key={i.id} style={styles.itemRow}>
            <T variant="body" style={styles.flex} numberOfLines={1}>{i.quantity}× {i.name}</T>
            <T variant="body" style={styles.bold}>{money(i.total)}</T>
          </Row>
        ))}
      <Divider />
      <Stat label="Subtotal" value={money(order.subtotal)} />
      {order.discountAmount > 0 && <Stat label="Discount" value={`-${money(order.discountAmount)}`} color={colors.success} />}
      {order.serviceCharge > 0 && <Stat label="Service charge" value={money(order.serviceCharge)} />}
      <Stat label="Tax" value={money(order.taxAmount)} />
      <Stat label="Total" value={money(order.total)} />
      {order.paidAmount > 0 && <Stat label="Paid" value={money(order.paidAmount)} color={colors.success} />}
    </Card>
  );

  const form = (
    <View style={styles.formCol}>
      <FadeIn>
        <View style={styles.dueCard}>
          <T variant="label" color="rgba(255,255,255,0.7)">Balance due</T>
          <AnimatedNumber value={due} format={money} style={styles.due} />
        </View>
      </FadeIn>

      <T variant="label" style={styles.section}>Payment method</T>
      <Row gap={spacing.sm}>
        {METHODS.map(m => {
          const active = m.value === method;
          const Icon = m.icon;
          return (
            <PressableScale key={m.value} onPress={() => setMethod(m.value)} style={[styles.method, active && styles.methodOn]}>
              <Icon size={22} color={active ? colors.primary600 : colors.textMuted} />
              <T variant="title" color={active ? colors.primary600 : colors.text}>{m.label}</T>
            </PressableScale>
          );
        })}
      </Row>

      <T variant="label" style={styles.section}>Amount to charge {isPartial ? '· partial' : ''}</T>
      <View style={styles.amountBox}>
        <TextInput
          value={amountStr ?? due.toFixed(2)}
          onChangeText={setAmountStr}
          keyboardType="decimal-pad"
          style={styles.amountInput}
          selectTextOnFocus
        />
      </View>
      <Row gap={spacing.sm} style={styles.mtSm}>
        <Button title="Full" size="sm" variant={!isPartial ? 'secondary' : 'outline'} onPress={() => setAmountStr(null)} />
        <Button title="Half" size="sm" variant="outline" onPress={() => setAmountStr(round2(due / 2).toFixed(2))} />
        <Button title="Split 3" size="sm" variant="outline" onPress={() => setAmountStr(round2(due / 3).toFixed(2))} />
      </Row>

      {method === 'CASH' ? (
        <>
          <T variant="label" style={styles.section}>Cash tendered</T>
          <Row wrap gap={spacing.sm}>
            {quick.map(v => (
              <PressableScale
                key={v}
                onPress={() => setTenderedStr(v.toFixed(2))}
                style={[styles.quick, tendered === v && styles.quickOn]}>
                <Text style={[styles.quickText, tendered === v && styles.quickTextOn]}>{v === round2(amount) ? 'Exact' : money(v)}</Text>
              </PressableScale>
            ))}
          </Row>
          <View style={[styles.amountBox, styles.mtSm]}>
            <TextInput
              value={tenderedStr}
              onChangeText={setTenderedStr}
              keyboardType="decimal-pad"
              placeholder="Custom amount"
              placeholderTextColor="#94A3B8"
              style={styles.tenderInput}
            />
          </View>
          <Row between style={styles.changeRow}>
            <T variant="h3">Change</T>
            <AnimatedNumber value={change} format={money} style={styles.change} duration={350} />
          </Row>
        </>
      ) : (
        <>
          <T variant="label" style={styles.section}>Reference (optional)</T>
          <View style={styles.amountBox}>
            <TextInput
              value={reference}
              onChangeText={setReference}
              placeholder={method === 'CARD' ? 'Last 4 digits / auth code' : 'Transaction ID'}
              placeholderTextColor="#94A3B8"
              style={styles.tenderInput}
            />
          </View>
        </>
      )}

      <Button
        title={isPartial ? `Charge ${money(amount)} (partial)` : `Charge ${money(amount)}`}
        size="lg"
        onPress={pay}
        loading={saving}
        style={styles.payBtn}
        full
      />
    </View>
  );

  return (
    <Screen title="Payment" subtitle={`Order #${order.orderNumber}`} back>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {isTablet ? (
          <Row style={styles.tabletRow} gap={spacing.xl}>
            <View style={styles.flex}>{summary}</View>
            <View style={styles.flex}>{form}</View>
          </Row>
        ) : (
          <>
            {form}
            <View style={styles.mtLg}>{summary}</View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  loader: { marginTop: 60 },
  mb: { marginBottom: spacing.md },
  mtSm: { marginTop: spacing.sm },
  mtLg: { marginTop: spacing.xl },
  content: { padding: spacing.lg, paddingBottom: 60 },
  tabletRow: { alignItems: 'flex-start' },
  formCol: {},
  paidWrap: { alignItems: 'center', gap: spacing.md, marginTop: 80 },
  itemRow: { paddingVertical: 4 },
  dueCard: { backgroundColor: colors.sidebar, borderRadius: radius.md, padding: spacing.xl },
  due: { color: colors.white, fontSize: 40, fontWeight: '800', letterSpacing: -1 },
  section: { marginTop: spacing.xl, marginBottom: spacing.sm },
  method: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  methodOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  amountBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  amountInput: { fontSize: 28, fontWeight: '800', color: colors.text, paddingVertical: 10, fontVariant: ['tabular-nums'] },
  tenderInput: { fontSize: 16, fontWeight: '600', color: colors.text, paddingVertical: 12 },
  quick: {
    paddingHorizontal: spacing.lg,
    height: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    minWidth: 90,
    alignItems: 'center',
  },
  quickOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  quickText: { fontWeight: '800', fontSize: 16, color: colors.text },
  quickTextOn: { color: colors.white },
  changeRow: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  change: { fontSize: 26, color: colors.primary600, fontWeight: '800' },
  payBtn: { marginTop: spacing.xl },
});
