import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import {
  Armchair,
  Edit3,
  Plus,
  ShoppingBag,
  Trash2,
  Users,
} from 'lucide-react-native';
import { api } from '../api';
import { Field, FormSheet } from '../components/Form';
import { Screen, useIsTablet } from '../components/Screen';
import { Sheet } from '../components/Sheet';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  FadeIn,
  IconButton,
  Row,
  SkeletonList,
  T,
} from '../components/ui';
import { confirm, toast } from '../hooks';
import { isMgmt, useAuth } from '../store/auth';
import { useCart } from '../store/cart';
import { alpha, colors, radius, spacing, tableStatusColor } from '../theme';
import type { DiningTable, TableStatus } from '../types';
import { money, timeAgo, titleCase } from '../utils/format';

const STATUSES: TableStatus[] = ['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING'];

const TABLE_FIELDS: Field[] = [
  { key: 'name', label: 'Table Name', placeholder: 'e.g. T1, VIP 1', required: true, half: true },
  { key: 'capacity', label: 'Capacity', type: 'number', placeholder: '4', required: true, half: true },
  { key: 'area', label: 'Area', placeholder: 'Main Hall', required: true },
  { key: 'isActive', label: 'Active', type: 'switch' },
];

export default function TablesScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const isTablet = useIsTablet();
  const role = useAuth(s => s.user?.role);
  const mgmt = isMgmt(role);
  const cart = useCart();

  const [area, setArea] = useState<string>('ALL');
  const [selected, setSelected] = useState<DiningTable | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DiningTable | null>(null);

  const tablesQuery = useQuery({
    queryKey: ['tables'],
    queryFn: () => api.tables(),
  });

  const tables = useMemo(() => tablesQuery.data ?? [], [tablesQuery.data]);
  const areas = useMemo(() => {
    const set = new Set<string>();
    tables.forEach(t => {
      if (t.area) {
        set.add(t.area);
      }
    });
    return ['ALL', ...Array.from(set)];
  }, [tables]);

  const filtered = useMemo(
    () => (area === 'ALL' ? tables : tables.filter(t => t.area === area)),
    [tables, area],
  );

  const counts = useMemo(() => {
    const c: Record<TableStatus, number> = { AVAILABLE: 0, OCCUPIED: 0, RESERVED: 0, CLEANING: 0 };
    tables.forEach(t => {
      c[t.status] = (c[t.status] ?? 0) + 1;
    });
    return c;
  }, [tables]);

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TableStatus }) =>
      api.setTableStatus(id, status),
    onSuccess: updated => {
      qc.invalidateQueries({ queryKey: ['tables'] });
      setSelected(updated);
      toast.success('Status updated', `${updated.name} is now ${titleCase(updated.status)}`);
    },
    onError: e => toast.apiError(e, 'Could not update status'),
  });

  const saveMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      editing ? api.updateTable(editing.id, body) : api.createTable(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tables'] });
      toast.success(editing ? 'Table updated' : 'Table created');
      setEditing(null);
    },
    onError: e => toast.apiError(e, 'Could not save table'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteTable(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tables'] });
      setFormOpen(false);
      setSelected(null);
      setEditing(null);
      toast.success('Table removed');
    },
    onError: e => toast.apiError(e, 'Could not delete table'),
  });

  const startOrderForTable = (table: DiningTable) => {
    cart.clear();
    cart.setType('DINE_IN');
    cart.setTable(table.id, table.name);
    cart.setGuests(Math.min(table.capacity, 2));
    setSelected(null);
    nav.navigate('Main', { screen: 'POS' });
  };

  const openOrder = (orderId: string) => {
    setSelected(null);
    nav.navigate('OrderDetail', { id: orderId });
  };

  const columns = isTablet ? 4 : 2;

  return (
    <Screen
      title="Tables"
      subtitle={`${counts.OCCUPIED} occupied · ${counts.AVAILABLE} available`}
      right={
        mgmt ? (
          <IconButton
            icon={Plus}
            color={colors.white}
            bg={colors.primary}
            label="Add table"
            onPress={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          />
        ) : undefined
      }>
      <View style={styles.top}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}>
          {STATUSES.map(st => (
            <View key={st} style={styles.legendPill}>
              <View style={[styles.dot, { backgroundColor: tableStatusColor[st] }]} />
              <T variant="caption" style={styles.bold}>
                {titleCase(st)} ({counts[st]})
              </T>
            </View>
          ))}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}>
          {areas.map(a => (
            <Chip
              key={a}
              label={a === 'ALL' ? 'All Areas' : a}
              selected={area === a}
              onPress={() => setArea(a)}
            />
          ))}
        </ScrollView>
      </View>

      {tablesQuery.isLoading ? (
        <SkeletonList count={6} height={110} />
      ) : (
        <FlatList
          key={columns}
          data={filtered}
          numColumns={columns}
          keyExtractor={t => t.id}
          columnWrapperStyle={styles.colWrap}
          contentContainerStyle={styles.grid}
          refreshControl={
            <RefreshControl
              refreshing={tablesQuery.isRefetching}
              onRefresh={() => {
                tablesQuery.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={Armchair}
              title="No tables found"
              subtitle="Try switching areas or add a new table."
            />
          }
          renderItem={({ item, index }) => {
            const color = tableStatusColor[item.status] ?? colors.slate;
            return (
              <FadeIn index={index} style={styles.cell}>
                <Card
                  onPress={() => setSelected(item)}
                  style={[
                    styles.tile,
                    {
                      borderColor: alpha(color, 0.35),
                      backgroundColor: alpha(color, 0.05),
                    },
                  ]}>
                  <Row between>
                    <T variant="h3" numberOfLines={1}>
                      {item.name}
                    </T>
                    <View style={[styles.statusDot, { backgroundColor: color }]} />
                  </Row>
                  <Row gap={4} style={styles.metaRow}>
                    <Users size={13} color={colors.textMuted} />
                    <T variant="caption">
                      {item.capacity} seats · {item.area}
                    </T>
                  </Row>
                  <View style={styles.tileFoot}>
                    <Badge label={item.status} color={color} />
                    {item.activeOrder ? (
                      <View style={styles.activeBox}>
                        <T variant="caption" style={styles.bold} color={colors.text}>
                          #{item.activeOrder.orderNumber} · {money(item.activeOrder.total)}
                        </T>
                        <T variant="caption">
                          {item.activeOrder.itemsCount} items · {timeAgo(item.activeOrder.createdAt)}
                        </T>
                      </View>
                    ) : null}
                  </View>
                </Card>
              </FadeIn>
            );
          }}
        />
      )}

      <Sheet
        visible={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.name} · ${selected.area}` : ''}
        subtitle={selected ? `Seats up to ${selected.capacity} guests` : ''}>
        {selected && (
          <View style={styles.sheetBody}>
            <Row between>
              <T variant="label">Current Status</T>
              <Badge
                label={selected.status}
                color={tableStatusColor[selected.status] ?? colors.slate}
              />
            </Row>

            {selected.activeOrder ? (
              <Card style={styles.orderSummary}>
                <Row between>
                  <View>
                    <T variant="title">Order #{selected.activeOrder.orderNumber}</T>
                    <T variant="caption">
                      {selected.activeOrder.itemsCount} items ·{' '}
                      {timeAgo(selected.activeOrder.createdAt)}
                    </T>
                  </View>
                  <T variant="h3">{money(selected.activeOrder.total)}</T>
                </Row>
                <Button
                  title="Open Active Order"
                  icon={ShoppingBag}
                  onPress={() => openOrder(selected.activeOrder!.id)}
                  style={styles.mtSm}
                />
              </Card>
            ) : (
              <Button
                title="Start New Dine-In Order"
                icon={Plus}
                onPress={() => startOrderForTable(selected)}
              />
            )}

            <View style={styles.statusSection}>
              <T variant="label">Change Table Status</T>
              <Row wrap gap={spacing.sm}>
                {STATUSES.map(st => (
                  <Chip
                    key={st}
                    label={titleCase(st)}
                    selected={selected.status === st}
                    color={tableStatusColor[st]}
                    onPress={() => {
                      if (selected.status !== st) {
                        statusMut.mutate({ id: selected.id, status: st });
                      }
                    }}
                  />
                ))}
              </Row>
            </View>

            {mgmt && (
              <Row gap={spacing.sm} style={styles.mtSm}>
                <Button
                  title="Edit Table"
                  variant="outline"
                  icon={Edit3}
                  style={styles.flex}
                  onPress={() => {
                    const target = selected;
                    setSelected(null);
                    setEditing(target);
                    setFormOpen(true);
                  }}
                />
                <Button
                  title="Delete"
                  variant="danger"
                  icon={Trash2}
                  style={styles.flex}
                  onPress={() =>
                    confirm(
                      'Delete table',
                      `Remove ${selected.name}? This cannot be undone.`,
                      () => deleteMut.mutate(selected.id),
                      'Delete',
                    )
                  }
                />
              </Row>
            )}
          </View>
        )}
      </Sheet>

      <FormSheet
        visible={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.name}` : 'New Table'}
        fields={TABLE_FIELDS}
        initial={
          editing
            ? (editing as unknown as Record<string, unknown>)
            : { capacity: 4, area: 'Main Hall', isActive: true }
        }
        onSubmit={body => saveMut.mutateAsync(body)}
        onDelete={
          editing
            ? () =>
                confirm(
                  'Delete table',
                  `Remove ${editing.name}?`,
                  () => deleteMut.mutate(editing.id),
                  'Delete',
                )
            : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  top: { gap: spacing.sm, paddingBottom: spacing.sm },
  chips: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  legendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  grid: { padding: spacing.lg, gap: spacing.md, paddingBottom: 100 },
  colWrap: { gap: spacing.md },
  cell: { flex: 1 },
  tile: { minHeight: 136, justifyContent: 'space-between', borderWidth: 1.2 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  metaRow: { marginTop: 4 },
  tileFoot: { marginTop: spacing.md, gap: spacing.xs },
  activeBox: {
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  sheetBody: { gap: spacing.md },
  orderSummary: { backgroundColor: colors.background },
  statusSection: { gap: spacing.sm },
  mtSm: { marginTop: spacing.sm },
});
