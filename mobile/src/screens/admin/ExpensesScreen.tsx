import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Wallet } from 'lucide-react-native';
import { api } from '../../api';
import { Field, FormSheet } from '../../components/Form';
import { Screen } from '../../components/Screen';
import {
  Badge,
  Card,
  Chip,
  EmptyState,
  FadeIn,
  IconButton,
  Row,
  SkeletonList,
  T,
} from '../../components/ui';
import { confirm, toast } from '../../hooks';
import { colors, spacing } from '../../theme';
import type { Expense } from '../../types';
import { formatDate, money, ymd } from '../../utils/format';

const EXPENSE_FIELDS: Field[] = [
  { key: 'title', label: 'Expense Title', placeholder: 'Fresh Produce Delivery', required: true },
  { key: 'category', label: 'Category', placeholder: 'Supplies, Utilities, Rent...', required: true, half: true },
  { key: 'amount', label: 'Amount', type: 'decimal', placeholder: '120.00', required: true, half: true },
  { key: 'date', label: 'Date', type: 'date', placeholder: 'YYYY-MM-DD' },
  { key: 'note', label: 'Note', type: 'multiline', placeholder: 'Invoice # or details' },
];

export default function ExpensesScreen() {
  const qc = useQueryClient();
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  const catsQuery = useQuery({
    queryKey: ['expenses', 'categories'],
    queryFn: api.expenseCategories,
  });

  const listQuery = useInfiniteQuery({
    queryKey: ['expenses', 'list', catFilter],
    queryFn: ({ pageParam }) =>
      api.expenses({
        category: catFilter === 'ALL' ? undefined : catFilter,
        page: pageParam,
        limit: 25,
      }),
    initialPageParam: 1,
    getNextPageParam: last => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
  });

  const categories = useMemo(() => catsQuery.data ?? [], [catsQuery.data]);
  const expenses = useMemo(
    () => listQuery.data?.pages.flatMap(p => p.data) ?? [],
    [listQuery.data],
  );
  const totalAmount = useMemo(
    () => expenses.reduce((s, e) => s + Number(e.amount ?? 0), 0),
    [expenses],
  );

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['expenses'] });
  };

  const saveMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      editing ? api.updateExpense(editing.id, body) : api.createExpense(body),
    onSuccess: () => {
      invalidate();
      toast.success(editing ? 'Expense updated' : 'Expense recorded');
      setEditing(null);
    },
    onError: e => toast.apiError(e, 'Could not save expense'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteExpense(id),
    onSuccess: () => {
      invalidate();
      setOpen(false);
      setEditing(null);
      toast.success('Expense deleted');
    },
    onError: e => toast.apiError(e, 'Could not delete expense'),
  });

  return (
    <Screen
      title="Expenses"
      subtitle={`${expenses.length} loaded · ${money(totalAmount)}`}
      back
      right={
        <IconButton
          icon={Plus}
          color={colors.white}
          bg={colors.primary}
          label="Add expense"
          onPress={() => {
            setEditing(null);
            setOpen(true);
          }}
        />
      }>
      <View style={styles.top}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="All Categories" selected={catFilter === 'ALL'} onPress={() => setCatFilter('ALL')} />
          {categories.map(c => (
            <Chip key={c} label={c} selected={catFilter === c} onPress={() => setCatFilter(c)} />
          ))}
        </ScrollView>
      </View>

      {listQuery.isLoading ? (
        <SkeletonList count={6} height={80} />
      ) : (
        <FlatList
          data={expenses}
          keyExtractor={e => e.id}
          contentContainerStyle={styles.list}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (listQuery.hasNextPage && !listQuery.isFetchingNextPage) {
              listQuery.fetchNextPage();
            }
          }}
          refreshControl={
            <RefreshControl
              refreshing={listQuery.isRefetching && !listQuery.isFetchingNextPage}
              onRefresh={() => {
                listQuery.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListFooterComponent={
            listQuery.isFetchingNextPage ? (
              <ActivityIndicator color={colors.primary} style={styles.loader} />
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              icon={Wallet}
              title="No expenses recorded"
              subtitle="Track ingredients, utilities, rent and other costs."
            />
          }
          renderItem={({ item, index }) => (
            <FadeIn index={index}>
              <Card
                onPress={() => {
                  setEditing(item);
                  setOpen(true);
                }}
                style={styles.card}>
                <Row between>
                  <View style={styles.flex}>
                    <T variant="title" numberOfLines={1}>
                      {item.title}
                    </T>
                    <Row gap={spacing.sm} style={styles.mtXs}>
                      <Badge label={item.category} color={colors.info} />
                      <T variant="caption">{formatDate(item.date)}</T>
                    </Row>
                    {item.note ? (
                      <T variant="caption" numberOfLines={1} style={styles.mtXs}>
                        {item.note}
                      </T>
                    ) : null}
                  </View>
                  <T variant="h3" color={colors.danger} style={styles.tabular}>
                    -{money(item.amount)}
                  </T>
                </Row>
              </Card>
            </FadeIn>
          )}
        />
      )}

      <FormSheet
        visible={open}
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Expense' : 'New Expense'}
        fields={EXPENSE_FIELDS}
        initial={
          editing
            ? (editing as unknown as Record<string, unknown>)
            : { category: categories[0] ?? 'Supplies', date: ymd() }
        }
        onSubmit={body => saveMut.mutateAsync(body)}
        onDelete={
          editing
            ? () =>
                confirm(
                  'Delete expense',
                  `Delete "${editing.title}"?`,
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
  tabular: { fontVariant: ['tabular-nums'] },
  mtXs: { marginTop: 4 },
  top: { paddingBottom: spacing.sm },
  chips: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 100 },
  card: { padding: spacing.md },
  loader: { marginVertical: spacing.lg },
});
