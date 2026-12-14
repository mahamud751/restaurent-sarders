import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  BadgePercent,
  ChevronRight,
  CreditCard,
  Minus,
  Plus,
  Receipt,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react-native';
import { api } from '../api';
import { OrderStatusBadge, PaymentBadge, orderTypeLabel } from '../components/OrderParts';
import { Screen, useIsTablet } from '../components/Screen';
import { Sheet } from '../components/Sheet';
import {
  Badge,
  Button,
  Card,
  Divider,
  FadeIn,
  IconButton,
  Input,
  PressableScale,
  Row,
  SectionTitle,
  Stat,
  T,
} from '../components/ui';
import { confirm, toast } from '../hooks';
import type { RootProps } from '../navigation/types';
import { useAuth, can } from '../store/auth';
import { useCart } from '../store/cart';
import { colors, orderStatusColor, radius, spacing } from '../theme';
import type { Order, OrderItemStatus, OrderStatus } from '../types';
import { formatDateTime, formatTime, money, titleCase } from '../utils/format';

const FLOW: OrderStatus[] = ['PENDING', 'PREPARING', 'READY', 'SERVED', 'COMPLETED'];
const ITEM_FLOW: OrderItemStatus[] = ['PENDING', 'PREPARING', 'READY', 'SERVED'];

export default function OrderDetailScreen({ route, navigation }: RootProps<'OrderDetail'>) {
  const { id } = route.params;
  const qc = useQueryClient();
  const isTablet = useIsTablet();
  const role = useAuth(s => s.user?.role);
  const setTarget = useCart(s => s.setTarget);
  const { data: order, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.order(id),
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [discountOpen, setDiscountOpen] = useState(false);
  const [code, setCode] = useState('');

  const apply = (o: Order) => {
    qc.setQueryData(['order', id], o);
    qc.invalidateQueries({ queryKey: ['orders'] });
    qc.invalidateQueries({ queryKey: ['tables'] });
    qc.invalidateQueries({ queryKey: ['kitchen'] });
  };

  const run = async (key: string, fn: () => Promise<Order>, success?: string) => {
    setBusy(key);
    try {
      const o = await fn();
      apply(o);
      if (success) {
        toast.success(success);
      }
      return true;
    } catch (e) {
      toast.apiError(e);
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (isLoading || !order) {
    return (
      <Screen title="Order" back>
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      </Screen>
    );
  }

  const closed = order.status === 'COMPLETED' || order.status === 'CANCELLED';
  const editable = !closed && order.paymentStatus !== 'PAID';
  const flowIdx = FLOW.indexOf(order.status);
  const next = !closed && flowIdx >= 0 && flowIdx < FLOW.length - 1 ? FLOW[flowIdx + 1] : null;
  const due = Number(order.total) - Number(order.paidAmount);

  const addItems = () => {
    setTarget({ orderId: order.id, orderNumber: order.orderNumber, tableName: order.table?.name });
    navigation.navigate('Main', { screen: 'POS' });
  };

  const info = (
    <Card>
      <Row between>
        <Row gap={spacing.sm}>
          <OrderStatusBadge status={order.status} />
          <PaymentBadge status={order.paymentStatus} />
        </Row>
        <Badge label={orderTypeLabel[order.type]} color={colors.primary} />
      </Row>
      <Divider />
      <Stat label="Created" value={formatDateTime(order.createdAt)} />
      {order.table && <Stat label="Table" value={order.table.name} />}
      <Stat label="Guests" value={String(order.guests)} />
      {order.customer && <Stat label="Customer" value={`${order.customer.name}${order.customer.phone ? ` · ${order.customer.phone}` : ''}`} />}
      {order.user && <Stat label="Staff" value={`${order.user.name} (${titleCase(order.user.role)})`} />}
      {order.deliveryAddress && <Stat label="Delivery" value={order.deliveryAddress} />}
      {order.notes && (
        <View style={styles.note}>
          <T variant="caption" color={colors.warning}>Note: {order.notes}</T>
        </View>
      )}
      {!closed && (
        <>
          <T variant="label" style={styles.flowLabel}>Progress</T>
          <Row gap={4}>
            {FLOW.map((s, i) => (
              <View
                key={s}
                style={[
                  styles.flowStep,
                  { backgroundColor: i <= flowIdx ? orderStatusColor[order.status] : colors.surface2 },
                ]}
              />
            ))}
          </Row>
          {next && (
            <Button
              title={`Mark as ${titleCase(next)}`}
              icon={ChevronRight}
              variant="dark"
              style={styles.mtMd}
              loading={busy === 'status'}
              onPress={() => run('status', () => api.setOrderStatus(order.id, next), `Order #${order.orderNumber} → ${titleCase(next)}`)}
            />
          )}
        </>
      )}
    </Card>
  );

  const items = (
    <Card>
      <SectionTitle
        title={`Items (${order.items.filter(i => i.status !== 'CANCELLED').length})`}
        action={editable ? { label: '+ Add items', onPress: addItems } : undefined}
      />
      {order.items.map((it, idx) => {
        const cancelled = it.status === 'CANCELLED';
        const itemNext = ITEM_FLOW[ITEM_FLOW.indexOf(it.status) + 1];
        return (
          <FadeIn key={it.id} index={idx}>
            <View style={[styles.item, cancelled && styles.itemCancelled]}>
              <View style={styles.flex}>
                <Row gap={spacing.sm}>
                  <T variant="title" style={[styles.flexShrink, cancelled && styles.strike]}>
                    {it.quantity}× {it.name}
                  </T>
                </Row>
                {it.addons && it.addons.length > 0 && (
                  <T variant="caption">+ {it.addons.map(a => a.name).join(', ')}</T>
                )}
                {it.notes ? <T variant="caption" color={colors.warning}>“{it.notes}”</T> : null}
                <Row gap={spacing.sm} style={styles.mtXs}>
                  <PressableScale
                    disabled={closed || cancelled || !itemNext}
                    onPress={() => itemNext && run(`item-${it.id}`, () => api.updateOrderItem(order.id, it.id, { status: itemNext }))}>
                    <Badge label={it.status} color={orderStatusColor[it.status] ?? colors.slate} />
                  </PressableScale>
                  <T variant="caption">{formatTime(it.createdAt)}</T>
                </Row>
              </View>
              <View style={styles.itemRight}>
                <T variant="title" style={styles.tabular}>{money(it.total)}</T>
                {editable && !cancelled && (
                  <Row gap={6} style={styles.mtXs}>
                    <IconButton
                      icon={it.quantity > 1 ? Minus : Trash2}
                      size={30}
                      color={it.quantity > 1 ? colors.text : colors.danger}
                      onPress={() =>
                        it.quantity > 1
                          ? run(`q-${it.id}`, () => api.updateOrderItem(order.id, it.id, { quantity: it.quantity - 1 }))
                          : confirm('Remove item', `Remove ${it.name} from the order?`, () =>
                              run(`d-${it.id}`, () => api.deleteOrderItem(order.id, it.id), 'Item removed'),
                            'Remove')
                      }
                    />
                    <IconButton
                      icon={Plus}
                      size={30}
                      onPress={() => run(`q-${it.id}`, () => api.updateOrderItem(order.id, it.id, { quantity: it.quantity + 1 }))}
                    />
                  </Row>
                )}
              </View>
            </View>
          </FadeIn>
        );
      })}
      <Divider />
      <Stat label="Subtotal" value={money(order.subtotal)} />
      {order.discountAmount > 0 && (
        <Stat label={`Discount${order.discount ? ` (${order.discount.code})` : ''}`} value={`-${money(order.discountAmount)}`} color={colors.success} />
      )}
      {order.serviceCharge > 0 && <Stat label="Service charge" value={money(order.serviceCharge)} />}
      <Stat label="Tax" value={money(order.taxAmount)} />
      <Row between style={styles.totalRow}>
        <T variant="h3">Total</T>
        <T variant="h2" style={styles.tabular}>{money(order.total)}</T>
      </Row>
      {order.paidAmount > 0 && <Stat label="Paid" value={money(order.paidAmount)} color={colors.success} />}
      {due > 0.004 && order.paidAmount > 0 && <Stat label="Balance due" value={money(due)} color={colors.danger} />}
      {editable && (
        <Button
          title={order.discount ? 'Change / remove discount' : 'Apply discount code'}
          icon={BadgePercent}
          variant="ghost"
          size="sm"
          onPress={() => setDiscountOpen(true)}
          style={styles.mtSm}
        />
      )}
    </Card>
  );

  const payments = order.payments.length > 0 && (
    <Card>
      <SectionTitle title="Payments" />
      {order.payments.map(p => (
        <Row between key={p.id} style={styles.payment}>
          <View>
            <T variant="title">{titleCase(p.method)}{p.reference ? ` · ${p.reference}` : ''}</T>
            <T variant="caption">
              {formatDateTime(p.createdAt)}{p.receivedBy ? ` · ${p.receivedBy.name}` : ''}
              {p.method === 'CASH' && p.tendered > 0 ? ` · tendered ${money(p.tendered)}, change ${money(p.change)}` : ''}
            </T>
          </View>
          <T variant="title" color={colors.success}>{money(p.amount)}</T>
        </Row>
      ))}
    </Card>
  );

  const actions = (
    <View style={styles.actions}>
      {!closed && order.paymentStatus !== 'PAID' && can(role, 'pay') && (
        <Button title={`Pay ${money(due)}`} icon={CreditCard} size="lg" onPress={() => navigation.navigate('Payment', { orderId: order.id })} full />
      )}
      {editable && (
        <Button title="Add items" icon={Plus} variant="secondary" onPress={addItems} full />
      )}
      <Row>
        <Button title="Receipt" icon={Receipt} variant="outline" onPress={() => navigation.navigate('Receipt', { orderId: order.id })} style={styles.flex} />
        {!closed && can(role, 'cancel') && (
          <Button title="Cancel" icon={Ban} variant="outline" onPress={() => setCancelOpen(true)} style={styles.flex} />
        )}
      </Row>
      {order.paymentStatus === 'PAID' && can(role, 'refund') && (
        <Button
          title="Refund order"
          icon={RotateCcw}
          variant="ghost"
          loading={busy === 'refund'}
          onPress={() => confirm('Refund order', `Mark order #${order.orderNumber} as refunded?`, () => run('refund', () => api.refundOrder(order.id), 'Order refunded'), 'Refund')}
        />
      )}
    </View>
  );

  return (
    <Screen title={`Order #${order.orderNumber}`} subtitle={formatDateTime(order.createdAt)} back right={order.guests ? (
      <Row gap={4}><Users size={14} color={colors.textMuted} /><T variant="muted">{order.guests}</T></Row>
    ) : undefined}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={colors.primary} colors={[colors.primary]} />}>
        {isTablet ? (
          <Row style={styles.top} gap={spacing.lg}>
            <View style={styles.flex}>{items}</View>
            <View style={styles.side}>
              {info}
              {payments}
              {actions}
            </View>
          </Row>
        ) : (
          <View style={styles.stack}>
            {info}
            {items}
            {payments}
            {actions}
          </View>
        )}
      </ScrollView>

      <Sheet
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={`Cancel order #${order.orderNumber}`}
        subtitle="This cannot be undone"
        footer={
          <Button
            title="Cancel order"
            variant="danger"
            loading={busy === 'cancel'}
            onPress={async () => {
              const ok = await run('cancel', () => api.cancelOrder(order.id, reason.trim() || undefined), 'Order cancelled');
              if (ok) {
                setCancelOpen(false);
                setReason('');
              }
            }}
            full
          />
        }>
        <Input label="Reason (optional)" value={reason} onChangeText={setReason} placeholder="e.g. customer left" multiline />
      </Sheet>

      <Sheet
        visible={discountOpen}
        onClose={() => setDiscountOpen(false)}
        title="Discount code"
        footer={
          <Row>
            {order.discount && (
              <Button
                title="Remove"
                variant="outline"
                style={styles.flex}
                onPress={async () => {
                  const ok = await run('disc', () => api.updateOrder(order.id, { discountCode: null }), 'Discount removed');
                  if (ok) setDiscountOpen(false);
                }}
              />
            )}
            <Button
              title="Apply"
              style={styles.flex}
              loading={busy === 'disc'}
              onPress={async () => {
                if (!code.trim()) return;
                const ok = await run('disc', () => api.updateOrder(order.id, { discountCode: code.trim().toUpperCase() }), 'Discount applied');
                if (ok) {
                  setDiscountOpen(false);
                  setCode('');
                }
              }}
            />
          </Row>
        }>
        {order.discount && <T variant="muted" style={styles.mbMd}>Current: {order.discount.code}</T>}
        <Input value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="e.g. WELCOME10" icon={BadgePercent} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  loader: { marginTop: 60 },
  content: { padding: spacing.lg, paddingBottom: 60 },
  top: { alignItems: 'flex-start' },
  side: { width: 380, gap: spacing.lg },
  stack: { gap: spacing.lg },
  note: { backgroundColor: '#FFFBEB', padding: spacing.sm, borderRadius: radius.sm, marginTop: spacing.sm },
  flowLabel: { marginTop: spacing.lg, marginBottom: spacing.sm },
  flowStep: { flex: 1, height: 6, borderRadius: 3 },
  mtXs: { marginTop: 6 },
  mtSm: { marginTop: spacing.sm },
  mtMd: { marginTop: spacing.md },
  mbMd: { marginBottom: spacing.md },
  item: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  itemCancelled: { opacity: 0.5 },
  strike: { textDecorationLine: 'line-through' },
  itemRight: { alignItems: 'flex-end' },
  totalRow: { marginTop: spacing.sm },
  payment: { paddingVertical: spacing.sm },
  actions: { gap: spacing.sm },
});
