import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { ClipboardList, Search, X } from 'lucide-react-native';
import { api } from '../api';
import { OrderCard } from '../components/OrderParts';
import { Screen, useIsTablet } from '../components/Screen';
import { Chip, EmptyState, FadeIn, IconButton, Input, SkeletonList } from '../components/ui';
import { colors, orderStatusColor, spacing } from '../theme';

const TABS: { key: string; label: string; status?: string }[] = [
  { key: 'active', label: 'Active', status: 'PENDING,PREPARING,READY,SERVED' },
  { key: 'all', label: 'All' },
  { key: 'PENDING', label: 'Pending', status: 'PENDING' },
  { key: 'PREPARING', label: 'Preparing', status: 'PREPARING' },
  { key: 'READY', label: 'Ready', status: 'READY' },
  { key: 'SERVED', label: 'Served', status: 'SERVED' },
  { key: 'COMPLETED', label: 'Completed', status: 'COMPLETED' },
  { key: 'CANCELLED', label: 'Cancelled', status: 'CANCELLED' },
];

function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function OrdersScreen() {
  const nav = useNavigation();
  const isTablet = useIsTablet();
  const [tab, setTab] = useState('active');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const status = TABS.find(t => t.key === tab)?.status;

  const query = useInfiniteQuery({
    queryKey: ['orders', 'list', tab, q],
    queryFn: ({ pageParam }) => api.orders({ status, search: q, page: pageParam, limit: 20 }),
    initialPageParam: 1,
    getNextPageParam: last => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
  });

  const orders = query.data?.pages.flatMap(p => p.data) ?? [];
  const total = query.data?.pages[0]?.meta.total ?? 0;
  const columns = isTablet ? 2 : 1;

  return (
    <Screen title="Orders" subtitle={query.isLoading ? 'Loading…' : `${total} orders`}>
      <View style={styles.top}>
        <Input
          icon={Search}
          value={search}
          onChangeText={setSearch}
          placeholder="Search order # or customer"
          containerStyle={styles.search}
          right={search ? <IconButton icon={X} size={26} bg={colors.surface2} onPress={() => setSearch('')} /> : null}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {TABS.map(t => (
            <Chip
              key={t.key}
              label={t.label}
              selected={tab === t.key}
              color={orderStatusColor[t.key] ?? colors.primary}
              onPress={() => setTab(t.key)}
            />
          ))}
        </ScrollView>
      </View>
      {query.isLoading ? (
        <SkeletonList count={6} height={96} />
      ) : (
        <FlatList
          key={columns}
          data={orders}
          numColumns={columns}
          keyExtractor={o => o.id}
          columnWrapperStyle={columns > 1 ? styles.colWrap : undefined}
          contentContainerStyle={styles.list}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) {
              query.fetchNextPage();
            }
          }}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching && !query.isFetchingNextPage}
              onRefresh={() => {
                query.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={ClipboardList}
              title={query.isError ? 'Could not load orders' : 'No orders'}
              subtitle={query.isError ? 'Pull down to retry' : 'Orders matching this filter will appear here'}
            />
          }
          ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={styles.footer} /> : undefined}
          renderItem={({ item, index }) => (
            <FadeIn index={index % 20} style={columns > 1 ? styles.flex : undefined}>
              <OrderCard order={item} onPress={() => nav.navigate('OrderDetail', { id: item.id })} />
            </FadeIn>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { paddingHorizontal: spacing.lg },
  search: { marginBottom: spacing.sm },
  tabs: { gap: spacing.sm, paddingBottom: spacing.md },
  list: { padding: spacing.lg, paddingTop: spacing.xs, gap: spacing.md, paddingBottom: 40 },
  colWrap: { gap: spacing.md },
  footer: { marginVertical: spacing.lg },
});
