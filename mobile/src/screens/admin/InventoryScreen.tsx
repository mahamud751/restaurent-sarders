import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Edit3,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import { api } from '../../api';
import { Field, FormSheet } from '../../components/Form';
import { Screen } from '../../components/Screen';
import { Sheet } from '../../components/Sheet';
import {
  Badge,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  FadeIn,
  IconButton,
  Input,
  Row,
  SkeletonList,
  T,
} from '../../components/ui';
import { confirm, toast } from '../../hooks';
import { isMgmt, useAuth } from '../../store/auth';
import { alpha, colors, spacing } from '../../theme';
import type { InventoryItem, StockMovementType } from '../../types';
import { formatDateTime, money, titleCase } from '../../utils/format';

const ITEM_FIELDS: Field[] = [
  { key: 'name', label: 'Ingredient / Item', placeholder: 'Beef Patty', required: true },
  { key: 'unit', label: 'Unit', placeholder: 'kg, pcs, L', required: true, half: true },
  { key: 'costPerUnit', label: 'Cost / Unit', type: 'decimal', placeholder: '4.50', half: true },
  { key: 'quantity', label: 'Current Qty', type: 'decimal', placeholder: '20', half: true },
  { key: 'minQuantity', label: 'Min Qty Alert', type: 'decimal', placeholder: '5', half: true },
  { key: 'supplier', label: 'Supplier', placeholder: 'Fresh Farms Co.' },
];

const MOVE_TYPES: StockMovementType[] = ['IN', 'OUT', 'ADJUSTMENT', 'WASTE'];
const MOVE_COLOR: Record<StockMovementType, string> = {
  IN: colors.success,
  OUT: colors.info,
  ADJUSTMENT: colors.warning,
  WASTE: colors.danger,
};

export default function InventoryScreen() {
  const qc = useQueryClient();
  const role = useAuth(s => s.user?.role);
  const mgmt = isMgmt(role);

  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);

  // Stock movement state
  const [moveType, setMoveType] = useState<StockMovementType>('IN');
  const [moveQty, setMoveQty] = useState('');
  const [moveNote, setMoveNote] = useState('');

  const listQuery = useQuery({
    queryKey: ['inventory', search, lowOnly],
    queryFn: () =>
      api.inventory({
        search: search.trim() || undefined,
        lowStock: lowOnly ? true : undefined,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ['inventory', 'detail', selectedId],
    queryFn: () => api.inventoryItem(selectedId!),
    enabled: !!selectedId,
  });

  const items = useMemo(() => listQuery.data ?? [], [listQuery.data]);
  const lowCount = useMemo(() => items.filter(i => i.isLowStock).length, [items]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['inventory'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const saveMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      editing ? api.updateInventory(editing.id, body) : api.createInventory(body),
    onSuccess: () => {
      invalidate();
      toast.success(editing ? 'Inventory item updated' : 'Inventory item added');
      setEditing(null);
    },
    onError: e => toast.apiError(e, 'Could not save item'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteInventory(id),
    onSuccess: () => {
      invalidate();
      setFormOpen(false);
      setSelectedId(null);
      setEditing(null);
      toast.success('Inventory item deleted');
    },
    onError: e => toast.apiError(e, 'Could not delete item'),
  });

  const moveMut = useMutation({
    mutationFn: ({
      id,
      type,
      quantity,
      note,
    }: {
      id: string;
      type: StockMovementType;
      quantity: number;
      note?: string;
    }) => api.addMovement(id, { type, quantity, note }),
    onSuccess: () => {
      invalidate();
      setMoveQty('');
      setMoveNote('');
      toast.success('Stock updated');
    },
    onError: e => toast.apiError(e, 'Could not record movement'),
  });

  const detail = detailQuery.data;

  const submitMovement = () => {
    if (!detail) {
      return;
    }
    const q = Number(moveQty);
    if (Number.isNaN(q) || q <= 0) {
      toast.error('Enter a positive quantity');
      return;
    }
    moveMut.mutate({
      id: detail.id,
      type: moveType,
      quantity: q,
      note: moveNote.trim() || undefined,
    });
  };

  return (
    <Screen
      title="Inventory"
      subtitle={`${items.length} items${lowCount > 0 ? ` · ${lowCount} low stock` : ''}`}
      back
      right={
        mgmt ? (
          <IconButton
            icon={Plus}
            color={colors.white}
            bg={colors.primary}
            label="Add inventory item"
            onPress={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          />
        ) : undefined
      }>
      <View style={styles.top}>
        <Input
          icon={Search}
          value={search}
          onChangeText={setSearch}
          placeholder="Search ingredients or supplier"
          containerStyle={styles.noMargin}
          right={
            search ? (
              <IconButton icon={X} size={26} bg={colors.surface2} onPress={() => setSearch('')} />
            ) : null
          }
        />
        <Row gap={spacing.sm}>
          <Chip label="All Stock" selected={!lowOnly} onPress={() => setLowOnly(false)} />
          <Chip
            label="Low Stock Only"
            selected={lowOnly}
            color={colors.danger}
            onPress={() => setLowOnly(true)}
          />
        </Row>
      </View>

      {listQuery.isLoading ? (
        <SkeletonList count={6} height={82} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={i => i.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={listQuery.isRefetching}
              onRefresh={() => {
                listQuery.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={Package}
              title={lowOnly ? 'No low-stock items' : 'No inventory items'}
              subtitle={lowOnly ? 'All items are above minimum thresholds.' : 'Tap + to track stock.'}
            />
          }
          renderItem={({ item, index }) => {
            const low = !!item.isLowStock;
            return (
              <FadeIn index={index}>
                <Card
                  onPress={() => setSelectedId(item.id)}
                  style={[
                    styles.card,
                    low && styles.lowCard,
                    low && { borderColor: alpha(colors.danger, 0.45) },
                  ]}>
                  <Row between>
                    <View style={styles.flex}>
                      <Row gap={6}>
                        {low && <AlertTriangle size={15} color={colors.danger} />}
                        <T variant="title" numberOfLines={1}>
                          {item.name}
                        </T>
                      </Row>
                      <T variant="caption">
                        Min: {item.minQuantity} {item.unit} · {money(item.costPerUnit)}/{item.unit}
                        {item.supplier ? ` · ${item.supplier}` : ''}
                      </T>
                    </View>
                    <View style={styles.rightCol}>
                      <T
                        variant="h3"
                        color={low ? colors.danger : colors.text}
                        style={styles.tabular}>
                        {item.quantity} {item.unit}
                      </T>
                      {low && <Badge label="Low" color={colors.danger} />}
                    </View>
                  </Row>
                </Card>
              </FadeIn>
            );
          }}
        />
      )}

      <Sheet
        visible={!!selectedId}
        onClose={() => setSelectedId(null)}
        title={detail?.name ?? 'Stock Details'}
        subtitle={detail ? `On hand: ${detail.quantity} ${detail.unit} (Min: ${detail.minQuantity})` : ''}>
        {detailQuery.isLoading || !detail ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : (
          <View style={styles.sheetBody}>
            {mgmt && (
              <>
                <Card style={styles.moveCard}>
                  <T variant="label" style={styles.mbSm}>
                    Record Stock Movement
                  </T>
                  <Row wrap gap={spacing.sm} style={styles.mbSm}>
                    {MOVE_TYPES.map(t => (
                      <Chip
                        key={t}
                        label={titleCase(t)}
                        selected={moveType === t}
                        color={MOVE_COLOR[t]}
                        onPress={() => setMoveType(t)}
                      />
                    ))}
                  </Row>
                  <Row gap={spacing.sm}>
                    <Input
                      label={moveType === 'ADJUSTMENT' ? `New Qty (${detail.unit})` : `Quantity (${detail.unit})`}
                      value={moveQty}
                      onChangeText={setMoveQty}
                      keyboardType="decimal-pad"
                      placeholder="10"
                      containerStyle={styles.flex}
                    />
                    <Input
                      label="Note"
                      value={moveNote}
                      onChangeText={setMoveNote}
                      placeholder="Delivery / prep"
                      containerStyle={styles.flex2}
                    />
                  </Row>
                  <Button
                    title={`Apply ${titleCase(moveType)}`}
                    icon={
                      moveType === 'IN'
                        ? ArrowDownLeft
                        : moveType === 'ADJUSTMENT'
                        ? SlidersHorizontal
                        : ArrowUpRight
                    }
                    loading={moveMut.isPending}
                    onPress={submitMovement}
                  />
                </Card>

                <Button
                  title="Edit Item Details"
                  variant="outline"
                  icon={Edit3}
                  onPress={() => {
                    setSelectedId(null);
                    setEditing(detail);
                    setFormOpen(true);
                  }}
                />
              </>
            )}

            <Divider />
            <T variant="h3">Recent Movements</T>
            {(detail.movements ?? []).length === 0 ? (
              <T variant="muted">No stock movements recorded yet.</T>
            ) : (
              <View style={styles.movesList}>
                {(detail.movements ?? []).map(m => (
                  <Card key={m.id} style={styles.moveRow}>
                    <Row between>
                      <Badge label={m.type} color={MOVE_COLOR[m.type] ?? colors.slate} />
                      <T variant="title" style={styles.tabular}>
                        {m.type === 'IN' ? '+' : m.type === 'ADJUSTMENT' ? '=' : '-'}
                        {m.quantity} {detail.unit}
                      </T>
                    </Row>
                    {m.note ? <T variant="caption" style={styles.mtXs}>{m.note}</T> : null}
                    <T variant="caption" style={styles.mtXs}>
                      {formatDateTime(m.createdAt)}
                      {m.user ? ` · ${m.user.name}` : ''}
                    </T>
                  </Card>
                ))}
              </View>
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
        title={editing ? `Edit ${editing.name}` : 'New Inventory Item'}
        fields={ITEM_FIELDS}
        initial={editing ? (editing as unknown as Record<string, unknown>) : { unit: 'kg', minQuantity: 5 }}
        onSubmit={body => saveMut.mutateAsync(body)}
        onDelete={
          editing && mgmt
            ? () =>
                confirm(
                  'Delete item',
                  `Delete ${editing.name} from inventory?`,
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
  flex2: { flex: 2 },
  tabular: { fontVariant: ['tabular-nums'] },
  noMargin: { marginBottom: 0 },
  mtXs: { marginTop: 4 },
  mbSm: { marginBottom: spacing.sm },
  top: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 100 },
  card: { padding: spacing.md },
  lowCard: { borderWidth: 1.2 },
  rightCol: { alignItems: 'flex-end', gap: 4 },
  loader: { marginVertical: spacing.lg },
  sheetBody: { gap: spacing.md },
  moveCard: { backgroundColor: colors.background },
  movesList: { gap: spacing.sm },
  moveRow: { padding: spacing.md },
});
