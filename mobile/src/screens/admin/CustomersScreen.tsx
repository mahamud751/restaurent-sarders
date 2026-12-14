import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { Award, Edit3, Mail, Phone, Plus, Search, Users, X } from 'lucide-react-native';
import { api } from '../../api';
import { Field, FormSheet } from '../../components/Form';
import { OrderCard } from '../../components/OrderParts';
import { Screen } from '../../components/Screen';
import { Sheet } from '../../components/Sheet';
import {
  Avatar,
  Button,
  Card,
  Divider,
  EmptyState,
  FadeIn,
  IconButton,
  Input,
  Row,
  SkeletonList,
  Stat,
  T,
} from '../../components/ui';
import { confirm, toast } from '../../hooks';
import { isMgmt, useAuth } from '../../store/auth';
import { colors, spacing } from '../../theme';
import type { Customer } from '../../types';
import { money } from '../../utils/format';

export default function CustomersScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const role = useAuth(s => s.user?.role);
  const mgmt = isMgmt(role);

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);

  const listQuery = useInfiniteQuery({
    queryKey: ['customers', search],
    queryFn: ({ pageParam }) =>
      api.customers({ search: search.trim() || undefined, page: pageParam, limit: 25 }),
    initialPageParam: 1,
    getNextPageParam: last => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
  });

  const detailQuery = useQuery({
    queryKey: ['customer', selectedId],
    queryFn: () => api.customer(selectedId!),
    enabled: !!selectedId,
  });

  const customers = useMemo(
    () => listQuery.data?.pages.flatMap(p => p.data) ?? [],
    [listQuery.data],
  );
  const total = listQuery.data?.pages[0]?.meta.total ?? 0;

  const fields = useMemo<Field[]>(() => {
    const base: Field[] = [
      { key: 'name', label: 'Full Name', placeholder: 'Jane Doe', required: true },
      { key: 'phone', label: 'Phone', type: 'phone', placeholder: '+1 555-0100', half: true },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'jane@example.com', half: true },
      { key: 'address', label: 'Delivery Address', placeholder: '123 Main St' },
      { key: 'notes', label: 'Notes', type: 'multiline', placeholder: 'Allergies, preferences...' },
    ];
    if (editing && mgmt) {
      base.push({ key: 'loyaltyPoints', label: 'Loyalty Points', type: 'number', placeholder: '0' });
    }
    return base;
  }, [editing, mgmt]);

  const saveMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      editing ? api.updateCustomer(editing.id, body) : api.createCustomer(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      if (editing) {
        qc.invalidateQueries({ queryKey: ['customer', editing.id] });
      }
      toast.success(editing ? 'Customer updated' : 'Customer created');
      setEditing(null);
    },
    onError: e => toast.apiError(e, 'Could not save customer'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteCustomer(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      setFormOpen(false);
      setSelectedId(null);
      setEditing(null);
      toast.success('Customer deleted');
    },
    onError: e => toast.apiError(e, 'Could not delete customer'),
  });

  const detail = detailQuery.data;

  return (
    <Screen
      title="Customers"
      subtitle={listQuery.isLoading ? 'Loading…' : `${total} customers`}
      back
      right={
        <IconButton
          icon={Plus}
          color={colors.white}
          bg={colors.primary}
          label="Add customer"
          onPress={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        />
      }>
      <View style={styles.top}>
        <Input
          icon={Search}
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, phone or email"
          containerStyle={styles.noMargin}
          right={
            search ? (
              <IconButton icon={X} size={26} bg={colors.surface2} onPress={() => setSearch('')} />
            ) : null
          }
        />
      </View>

      {listQuery.isLoading ? (
        <SkeletonList count={6} height={82} />
      ) : (
        <FlatList
          data={customers}
          keyExtractor={c => c.id}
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
              icon={Users}
              title="No customers found"
              subtitle="Add regular guests to track loyalty and order history."
            />
          }
          renderItem={({ item, index }) => (
            <FadeIn index={index}>
              <Card onPress={() => setSelectedId(item.id)} style={styles.card}>
                <Row gap={spacing.md}>
                  <Avatar name={item.name} size={44} color={colors.info} />
                  <View style={styles.flex}>
                    <T variant="title" numberOfLines={1}>
                      {item.name}
                    </T>
                    <T variant="caption" numberOfLines={1}>
                      {item.phone ?? item.email ?? 'No contact info'}
                    </T>
                    <Row gap={spacing.md} style={styles.mtXs}>
                      <T variant="caption" color={colors.primary600} style={styles.bold}>
                        {item.loyaltyPoints} pts
                      </T>
                      <T variant="caption">
                        {item.visits} visit{item.visits === 1 ? '' : 's'}
                      </T>
                    </Row>
                  </View>
                  <T variant="title" style={styles.tabular}>
                    {money(item.totalSpent)}
                  </T>
                </Row>
              </Card>
            </FadeIn>
          )}
        />
      )}

      <Sheet
        visible={!!selectedId}
        onClose={() => setSelectedId(null)}
        title={detail?.name ?? 'Customer'}
        subtitle={detail ? `${detail.visits} visits · ${detail.loyaltyPoints} loyalty pts` : ''}>
        {detailQuery.isLoading || !detail ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : (
          <View style={styles.detailBody}>
            <Card style={styles.detailCard}>
              <Stat label="Total Spent" value={money(detail.totalSpent)} color={colors.primary600} />
              <Stat label="Loyalty Points" value={`${detail.loyaltyPoints} pts`} />
              <Stat label="Visits" value={String(detail.visits)} />
              {detail.phone ? (
                <Row gap={spacing.sm} style={styles.mtXs}>
                  <Phone size={14} color={colors.textMuted} />
                  <T variant="body">{detail.phone}</T>
                </Row>
              ) : null}
              {detail.email ? (
                <Row gap={spacing.sm} style={styles.mtXs}>
                  <Mail size={14} color={colors.textMuted} />
                  <T variant="body">{detail.email}</T>
                </Row>
              ) : null}
              {detail.address ? (
                <T variant="caption" style={styles.mtXs}>
                  Address: {detail.address}
                </T>
              ) : null}
              {detail.notes ? (
                <T variant="caption" style={styles.mtXs}>
                  Notes: {detail.notes}
                </T>
              ) : null}
            </Card>

            <Button
              title="Edit Customer"
              variant="outline"
              icon={Edit3}
              onPress={() => {
                setSelectedId(null);
                setEditing(detail);
                setFormOpen(true);
              }}
            />

            <Divider />
            <Row gap={spacing.xs}>
              <Award size={16} color={colors.primary} />
              <T variant="h3">Recent Orders ({detail.orders?.length ?? 0})</T>
            </Row>
            {(detail.orders ?? []).length === 0 ? (
              <T variant="muted">No orders for this customer yet.</T>
            ) : (
              <View style={styles.ordersList}>
                {(detail.orders ?? []).map(o => (
                  <OrderCard
                    key={o.id}
                    order={o}
                    onPress={() => {
                      setSelectedId(null);
                      nav.navigate('OrderDetail', { id: o.id });
                    }}
                  />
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
        title={editing ? `Edit ${editing.name}` : 'New Customer'}
        fields={fields}
        initial={editing ? (editing as unknown as Record<string, unknown>) : undefined}
        onSubmit={body => saveMut.mutateAsync(body)}
        onDelete={
          editing && mgmt
            ? () =>
                confirm(
                  'Delete customer',
                  `Delete ${editing.name}?`,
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
  tabular: { fontVariant: ['tabular-nums'] },
  noMargin: { marginBottom: 0 },
  mtXs: { marginTop: 4 },
  top: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 100 },
  card: { padding: spacing.md },
  loader: { marginVertical: spacing.lg },
  detailBody: { gap: spacing.md },
  detailCard: { backgroundColor: colors.background, gap: 4 },
  ordersList: { gap: spacing.sm },
});
