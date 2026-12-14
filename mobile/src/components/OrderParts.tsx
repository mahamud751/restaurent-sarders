import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Armchair, ShoppingBag, Truck, User as UserIcon } from 'lucide-react-native';
import { Badge, Card, Row, T } from './ui';
import { colors, orderStatusColor, paymentStatusColor, spacing } from '../theme';
import type { Order, OrderType } from '../types';
import { money, timeAgo } from '../utils/format';

export const OrderStatusBadge = ({ status }: { status: string }) => (
  <Badge label={status} color={orderStatusColor[status] ?? colors.slate} />
);
export const PaymentBadge = ({ status }: { status: string }) => (
  <Badge label={status} color={paymentStatusColor[status] ?? colors.slate} />
);

export const orderTypeIcon = (t: OrderType) =>
  t === 'DINE_IN' ? Armchair : t === 'TAKEAWAY' ? ShoppingBag : Truck;

export const orderTypeLabel: Record<OrderType, string> = {
  DINE_IN: 'Dine in',
  TAKEAWAY: 'Takeaway',
  DELIVERY: 'Delivery',
};

export function OrderCard({ order, onPress }: { order: Order; onPress?: () => void }) {
  const Icon = orderTypeIcon(order.type);
  const itemsCount = order.items?.reduce((s, i) => s + (i.status === 'CANCELLED' ? 0 : i.quantity), 0) ?? 0;
  return (
    <Card onPress={onPress} style={styles.card}>
      <Row between>
        <Row gap={spacing.sm}>
          <View style={styles.icon}>
            <Icon size={18} color={colors.primary600} />
          </View>
          <View>
            <T variant="title">#{order.orderNumber}</T>
            <T variant="caption">
              {order.table?.name ?? orderTypeLabel[order.type]} · {timeAgo(order.createdAt)}
            </T>
          </View>
        </Row>
        <T variant="h3" style={styles.total}>{money(order.total)}</T>
      </Row>
      <Row between style={styles.bottom}>
        <Row gap={spacing.sm}>
          <OrderStatusBadge status={order.status} />
          <PaymentBadge status={order.paymentStatus} />
        </Row>
        <Row gap={4}>
          {order.customer && <UserIcon size={12} color={colors.textMuted} />}
          <T variant="caption" numberOfLines={1} style={styles.meta}>
            {order.customer?.name ?? `${itemsCount} item${itemsCount === 1 ? '' : 's'}`}
          </T>
        </Row>
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  total: { fontVariant: ['tabular-nums'] },
  bottom: { marginTop: spacing.md },
  meta: { maxWidth: 120 },
});
