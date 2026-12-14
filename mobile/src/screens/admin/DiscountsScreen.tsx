import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Switch, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Percent, Plus, Tag } from 'lucide-react-native';
import { api } from '../../api';
import { Field, FormSheet } from '../../components/Form';
import { Screen } from '../../components/Screen';
import {
  Badge,
  Card,
  EmptyState,
  FadeIn,
  IconButton,
  Row,
  SkeletonList,
  T,
} from '../../components/ui';
import { confirm, toast } from '../../hooks';
import { alpha, colors, radius, spacing } from '../../theme';
import type { Discount } from '../../types';
import { formatDate, money } from '../../utils/format';

const DISCOUNT_FIELDS: Field[] = [
  { key: 'name', label: 'Promo Name', placeholder: 'Welcome Discount', required: true },
  { key: 'code', label: 'Code', placeholder: 'WELCOME10', required: true, half: true },
  { key: 'value', label: 'Value', type: 'decimal', placeholder: '10', required: true, half: true },
  {
    key: 'type',
    label: 'Discount Type',
    type: 'select',
    required: true,
    options: [
      { value: 'PERCENT', label: 'Percentage (%)' },
      { value: 'FIXED', label: 'Fixed Amount' },
    ],
  },
  { key: 'minOrder', label: 'Min Order Amount', type: 'decimal', placeholder: '0', half: true },
  { key: 'expiresAt', label: 'Expires On', type: 'date', placeholder: 'YYYY-MM-DD', half: true },
  { key: 'isActive', label: 'Active', type: 'switch' },
];

export default function DiscountsScreen() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Discount | null>(null);

  const query = useQuery({
    queryKey: ['discounts'],
    queryFn: api.discounts,
  });

  const discounts = useMemo(() => query.data ?? [], [query.data]);

  const saveMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => {
      const payload = {
        ...body,
        code: typeof body.code === 'string' ? body.code.toUpperCase() : body.code,
      };
      return editing ? api.updateDiscount(editing.id, payload) : api.createDiscount(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['discounts'] });
      toast.success(editing ? 'Discount updated' : 'Discount created');
      setEditing(null);
    },
    onError: e => toast.apiError(e, 'Could not save discount'),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.updateDiscount(id, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['discounts'] }),
    onError: e => toast.apiError(e, 'Could not update discount'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteDiscount(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['discounts'] });
      setOpen(false);
      setEditing(null);
      toast.success('Discount deleted');
    },
    onError: e => toast.apiError(e, 'Could not delete discount'),
  });

  return (
    <Screen
      title="Discounts"
      subtitle={`${discounts.length} promo code${discounts.length === 1 ? '' : 's'}`}
      back
      right={
        <IconButton
          icon={Plus}
          color={colors.white}
          bg={colors.primary}
          label="Add discount"
          onPress={() => {
            setEditing(null);
            setOpen(true);
          }}
        />
      }>
      {query.isLoading ? (
        <SkeletonList count={5} height={86} />
      ) : (
        <FlatList
          data={discounts}
          keyExtractor={d => d.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => {
                query.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={Percent}
              title="No discount codes"
              subtitle="Create percentage or fixed promo codes for checkout."
            />
          }
          renderItem={({ item, index }) => {
            const expired = !!item.expiresAt && new Date(item.expiresAt).getTime() < Date.now();
            return (
              <FadeIn index={index}>
                <Card
                  onPress={() => {
                    setEditing(item);
                    setOpen(true);
                  }}
                  style={[styles.card, !item.isActive && styles.inactive]}>
                  <Row gap={spacing.md}>
                    <View style={styles.codeBox}>
                      <Tag size={18} color={colors.primary600} />
                    </View>
                    <View style={styles.flex}>
                      <Row gap={6} wrap>
                        <T variant="title">{item.code}</T>
                        <Badge
                          label={item.type === 'PERCENT' ? `${item.value}% OFF` : `${money(item.value)} OFF`}
                          color={colors.success}
                        />
                        {expired && <Badge label="Expired" color={colors.danger} />}
                      </Row>
                      <T variant="caption">{item.name}</T>
                      <T variant="caption">
                        {item.minOrder > 0 ? `Min order ${money(item.minOrder)}` : 'No minimum'}
                        {item.expiresAt ? ` · Exp ${formatDate(item.expiresAt)}` : ''}
                      </T>
                    </View>
                    <Switch
                      value={item.isActive}
                      onValueChange={v => toggleMut.mutate({ id: item.id, isActive: v })}
                      trackColor={{ true: colors.primary, false: colors.border }}
                      thumbColor={colors.white}
                    />
                  </Row>
                </Card>
              </FadeIn>
            );
          }}
        />
      )}

      <FormSheet
        visible={open}
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.code}` : 'New Discount'}
        fields={DISCOUNT_FIELDS}
        initial={
          editing
            ? (editing as unknown as Record<string, unknown>)
            : { type: 'PERCENT', minOrder: 0, isActive: true }
        }
        onSubmit={body => saveMut.mutateAsync(body)}
        onDelete={
          editing
            ? () =>
                confirm(
                  'Delete discount',
                  `Delete promo code "${editing.code}"?`,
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
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 100 },
  card: { padding: spacing.md },
  inactive: { opacity: 0.6 },
  codeBox: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: alpha(colors.primary, 0.12),
    alignItems: 'center',
    justifyContent: 'center',
  },
});
