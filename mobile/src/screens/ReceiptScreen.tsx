import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCheck, Plus, Share2 } from 'lucide-react-native';
import { api } from '../api';
import { orderTypeLabel } from '../components/OrderParts';
import { Screen } from '../components/Screen';
import { Button, Row, T } from '../components/ui';
import { toast, useSettings } from '../hooks';
import type { RootProps } from '../navigation/types';
import { colors, radius, shadow, spacing } from '../theme';
import type { Order, Settings } from '../types';
import { formatDateTime, money, titleCase } from '../utils/format';

export function receiptText(order: Order, s?: Settings) {
  const W = 32;
  const line = '-'.repeat(W);
  const lr = (l: string, r: string) => {
    const space = Math.max(1, W - l.length - r.length);
    return `${l}${' '.repeat(space)}${r}`;
  };
  const center = (t: string) => ' '.repeat(Math.max(0, Math.floor((W - t.length) / 2))) + t;
  const out: string[] = [];
  out.push(center(s?.restaurantName ?? 'Receipt'));
  if (s?.address) out.push(center(s.address));
  if (s?.phone) out.push(center(s.phone));
  out.push(line);
  out.push(`Order #${order.orderNumber}  ${orderTypeLabel[order.type]}`);
  if (order.table) out.push(`Table: ${order.table.name}`);
  if (order.customer) out.push(`Customer: ${order.customer.name}`);
  out.push(formatDateTime(order.createdAt));
  if (order.user) out.push(`Served by: ${order.user.name}`);
  out.push(line);
  order.items
    .filter(i => i.status !== 'CANCELLED')
    .forEach(i => {
      out.push(lr(`${i.quantity}x ${i.name}`.slice(0, W - 10), money(i.total)));
      (i.addons ?? []).forEach(a => out.push(`   + ${a.name}`));
      if (i.notes) out.push(`   "${i.notes}"`);
    });
  out.push(line);
  out.push(lr('Subtotal', money(order.subtotal)));
  if (order.discountAmount > 0) out.push(lr(`Discount${order.discount ? ` (${order.discount.code})` : ''}`, `-${money(order.discountAmount)}`));
  if (order.serviceCharge > 0) out.push(lr('Service charge', money(order.serviceCharge)));
  out.push(lr('Tax', money(order.taxAmount)));
  out.push(lr('TOTAL', money(order.total)));
  out.push(line);
  order.payments.forEach(p => {
    out.push(lr(titleCase(p.method), money(p.amount)));
    if (p.method === 'CASH' && p.tendered > 0) {
      out.push(lr('  Tendered', money(p.tendered)));
      out.push(lr('  Change', money(p.change)));
    }
  });
  out.push(lr('Paid', money(order.paidAmount)));
  out.push(line);
  if (s?.receiptFooter) out.push(center(s.receiptFooter));
  return out.join('\n');
}

export default function ReceiptScreen({ route, navigation }: RootProps<'Receipt'>) {
  const { orderId } = route.params;
  const qc = useQueryClient();
  const { data: settings } = useSettings();
  const { data: order, isLoading } = useQuery({ queryKey: ['order', orderId], queryFn: () => api.order(orderId) });
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, stiffness: 260, damping: 14, useNativeDriver: true }).start();
  }, [pop]);

  const share = async () => {
    if (!order) return;
    try {
      await Share.share({ message: receiptText(order, settings), title: `Receipt #${order.orderNumber}` });
    } catch (e) {
      toast.apiError(e, 'Share failed');
    }
  };

  const complete = async () => {
    if (!order) return;
    try {
      const o = await api.setOrderStatus(order.id, 'COMPLETED');
      qc.setQueryData(['order', order.id], o);
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['tables'] });
      toast.success(`Order #${o.orderNumber} completed`);
    } catch (e) {
      toast.apiError(e);
    }
  };

  const newOrder = () => {
    navigation.navigate('Main');
  };

  if (isLoading || !order) {
    return (
      <Screen title="Receipt" back>
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      </Screen>
    );
  }

  const canComplete = order.status !== 'COMPLETED' && order.status !== 'CANCELLED';

  return (
    <Screen title="Receipt" back>
      <ScrollView contentContainerStyle={styles.content}>
        {order.paymentStatus === 'PAID' && (
          <View style={styles.successWrap}>
            <Animated.View style={[styles.successIcon, { transform: [{ scale: pop }] }]}>
              <Check size={36} color={colors.white} strokeWidth={3} />
            </Animated.View>
            <T variant="h2">Payment successful</T>
            <T variant="muted">{money(order.paidAmount)} received</T>
          </View>
        )}
        <View style={styles.paper}>
          <Text style={styles.mono}>{receiptText(order, settings)}</Text>
        </View>
        <Row style={styles.actions}>
          <Button title="Share" icon={Share2} variant="outline" onPress={share} style={styles.flex} />
          {canComplete && <Button title="Complete" icon={CheckCheck} variant="success" onPress={complete} style={styles.flex} />}
        </Row>
        <Button title="New order" icon={Plus} size="lg" onPress={newOrder} full style={styles.newBtn} />
        <Button title="View order details" variant="ghost" onPress={() => navigation.navigate('OrderDetail', { id: order.id })} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loader: { marginTop: 60 },
  content: { padding: spacing.lg, paddingBottom: 60, maxWidth: 520, width: '100%', alignSelf: 'center' },
  successWrap: { alignItems: 'center', gap: 4, marginBottom: spacing.xl },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  paper: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.card,
  },
  mono: {
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 12.5,
    color: colors.text,
    lineHeight: 19,
  },
  actions: { marginTop: spacing.xl },
  newBtn: { marginTop: spacing.md },
});
