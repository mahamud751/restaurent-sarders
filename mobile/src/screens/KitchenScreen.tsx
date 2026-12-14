import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChefHat, Clock, Flame } from 'lucide-react-native';
import { api } from '../api';
import { orderTypeLabel } from '../components/OrderParts';
import { Screen, useIsTablet } from '../components/Screen';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  FadeIn,
  Row,
  SkeletonList,
  T,
} from '../components/ui';
import { toast } from '../hooks';
import { alpha, colors, orderStatusColor, radius, spacing } from '../theme';
import type { Order, OrderItem, OrderItemStatus, OrderStatus } from '../types';
import { elapsed, titleCase } from '../utils/format';

type Filter = 'ALL' | 'PENDING' | 'PREPARING' | 'READY';

const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  PENDING: { next: 'PREPARING', label: 'Start Preparing' },
  PREPARING: { next: 'READY', label: 'Mark Ready' },
  READY: { next: 'SERVED', label: 'Mark Served' },
};

const NEXT_ITEM_STATUS: Partial<Record<OrderItemStatus, OrderItemStatus>> = {
  PENDING: 'PREPARING',
  PREPARING: 'READY',
  READY: 'SERVED',
};

export default function KitchenScreen() {
  const qc = useQueryClient();
  const isTablet = useIsTablet();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const kitchenQuery = useQuery({
    queryKey: ['kitchen'],
    queryFn: api.kitchenOrders,
    refetchInterval: 30_000,
  });

  const orders = useMemo(() => kitchenQuery.data ?? [], [kitchenQuery.data]);

  const counts = useMemo(() => {
    const c = { ALL: orders.length, PENDING: 0, PREPARING: 0, READY: 0 };
    orders.forEach(o => {
      if (o.status === 'PENDING' || o.status === 'PREPARING' || o.status === 'READY') {
        c[o.status] += 1;
      }
    });
    return c;
  }, [orders]);

  const filtered = useMemo(
    () => (filter === 'ALL' ? orders : orders.filter(o => o.status === filter)),
    [orders, filter],
  );

  const orderStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      api.setOrderStatus(id, status),
    onSuccess: updated => {
      qc.invalidateQueries({ queryKey: ['kitchen'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      toast.success(`Order #${updated.orderNumber}`, `Moved to ${titleCase(updated.status)}`);
    },
    onError: e => toast.apiError(e, 'Could not update ticket'),
  });

  const itemStatusMut = useMutation({
    mutationFn: ({
      orderId,
      itemId,
      status,
    }: {
      orderId: string;
      itemId: string;
      status: OrderItemStatus;
    }) => api.updateOrderItem(orderId, itemId, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kitchen'] });
    },
    onError: e => toast.apiError(e, 'Could not update item'),
  });

  const columns = isTablet ? 2 : 1;

  const renderTicket = ({ item, index }: { item: Order; index: number }) => {
    const timer = elapsed(item.createdAt, now);
    const timerColor =
      timer.minutes >= 20 ? colors.danger : timer.minutes >= 10 ? colors.warning : colors.success;
    const statusColor = orderStatusColor[item.status] ?? colors.slate;
    const nextAction = NEXT_ORDER_STATUS[item.status];
    const activeItems = item.items.filter(it => it.status !== 'CANCELLED');

    return (
      <FadeIn index={index} style={styles.cell}>
        <Card
          style={[
            styles.ticket,
            { borderTopColor: statusColor },
          ]}>
          <Row between>
            <View style={styles.flex}>
              <Row gap={spacing.sm}>
                <T variant="h3">#{item.orderNumber}</T>
                <Badge label={item.status} color={statusColor} />
              </Row>
              <T variant="caption" style={styles.mtXs}>
                {item.table?.name ?? orderTypeLabel[item.type]}
                {item.customer ? ` · ${item.customer.name}` : ''}
                {item.guests ? ` · ${item.guests}g` : ''}
              </T>
            </View>
            <View style={[styles.timerPill, { backgroundColor: alpha(timerColor, 0.14) }]}>
              <Clock size={13} color={timerColor} />
              <T variant="caption" style={[styles.bold, styles.tabular]} color={timerColor}>
                {timer.label}
              </T>
            </View>
          </Row>

          {item.notes ? (
            <View style={styles.orderNote}>
              <T variant="caption" color={colors.primary600} style={styles.bold}>
                Note: {item.notes}
              </T>
            </View>
          ) : null}

          <View style={styles.itemsList}>
            {activeItems.map((it: OrderItem) => {
              const nextItemSt = NEXT_ITEM_STATUS[it.status];
              const done = it.status === 'READY' || it.status === 'SERVED';
              const itemColor = orderStatusColor[it.status] ?? colors.slate;
              return (
                <Pressable
                  key={it.id}
                  onPress={() => {
                    if (nextItemSt) {
                      itemStatusMut.mutate({
                        orderId: item.id,
                        itemId: it.id,
                        status: nextItemSt,
                      });
                    }
                  }}
                  style={[styles.itemRow, done && styles.itemDone]}>
                  <View style={[styles.qtyBadge, { backgroundColor: alpha(itemColor, 0.14) }]}>
                    <T variant="caption" style={styles.bold} color={itemColor}>
                      {it.quantity}×
                    </T>
                  </View>
                  <View style={styles.flex}>
                    <T
                      variant="body"
                      style={[styles.bold, done && styles.strike]}>
                      {it.name}
                    </T>
                    {it.addons && it.addons.length > 0 ? (
                      <T variant="caption">
                        + {it.addons.map(a => a.name).join(', ')}
                      </T>
                    ) : null}
                    {it.notes ? (
                      <T variant="caption" color={colors.danger}>
                        “{it.notes}”
                      </T>
                    ) : null}
                  </View>
                  <View style={[styles.itemStatusPill, { borderColor: itemColor }]}>
                    {done ? (
                      <Check size={12} color={itemColor} />
                    ) : (
                      <Flame size={12} color={itemColor} />
                    )}
                    <T variant="caption" color={itemColor} style={styles.bold}>
                      {titleCase(it.status)}
                    </T>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {nextAction ? (
            <Button
              title={nextAction.label}
              variant={item.status === 'PREPARING' ? 'success' : item.status === 'READY' ? 'dark' : 'primary'}
              size="sm"
              loading={orderStatusMut.isPending && orderStatusMut.variables?.id === item.id}
              onPress={() => orderStatusMut.mutate({ id: item.id, status: nextAction.next })}
              style={styles.bumpBtn}
            />
          ) : null}
        </Card>
      </FadeIn>
    );
  };

  return (
    <Screen
      title="Kitchen Display"
      subtitle={`${counts.PENDING} pending · ${counts.PREPARING} preparing · ${counts.READY} ready`}>
      <View style={styles.top}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}>
          {(['ALL', 'PENDING', 'PREPARING', 'READY'] as Filter[]).map(f => (
            <Chip
              key={f}
              label={f === 'ALL' ? 'All Tickets' : titleCase(f)}
              count={counts[f]}
              selected={filter === f}
              color={f === 'ALL' ? colors.primary : orderStatusColor[f]}
              onPress={() => setFilter(f)}
            />
          ))}
        </ScrollView>
      </View>

      {kitchenQuery.isLoading ? (
        <SkeletonList count={4} height={180} />
      ) : (
        <FlatList
          key={columns}
          data={filtered}
          numColumns={columns}
          keyExtractor={o => o.id}
          columnWrapperStyle={columns > 1 ? styles.colWrap : undefined}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={kitchenQuery.isRefetching}
              onRefresh={() => {
                kitchenQuery.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={ChefHat}
              title="Kitchen is all caught up"
              subtitle="New tickets will pop in automatically in real time."
            />
          }
          renderItem={renderTicket}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  tabular: { fontVariant: ['tabular-nums'] },
  mtXs: { marginTop: 2 },
  top: { paddingBottom: spacing.sm },
  chips: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.md, paddingBottom: 100 },
  colWrap: { gap: spacing.md },
  cell: { flex: 1 },
  ticket: { gap: spacing.md, borderTopWidth: 4 },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  orderNote: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  itemsList: { gap: spacing.sm },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  itemDone: { opacity: 0.65 },
  strike: { textDecorationLine: 'line-through' },
  qtyBadge: {
    minWidth: 32,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  itemStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  bumpBtn: { marginTop: spacing.xs },
});
