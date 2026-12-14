import React, { useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, Sparkles, UtensilsCrossed, X } from 'lucide-react-native';
import { api } from '../../api';
import { Sheet } from '../../components/Sheet';
import { Chip, EmptyState, FadeIn, IconButton, Input, Row, Skeleton, T } from '../../components/ui';
import { useSettings } from '../../hooks';
import { CartLine, useCart } from '../../store/cart';
import { alpha, colors, radius, spacing } from '../../theme';
import type { MenuItem } from '../../types';
import { CartBar, CartPanel } from './Cart';
import { ItemSheet, MenuItemCard } from './MenuParts';

export default function POSScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 768;
  const { data: settings } = useSettings();
  const [category, setCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<MenuItem | null>(null);
  const [editing, setEditing] = useState<CartLine | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const lines = useCart(s => s.lines);
  const target = useCart(s => s.target);
  const add = useCart(s => s.add);
  const updateLine = useCart(s => s.updateLine);
  const setTarget = useCart(s => s.setTarget);

  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api.categories() });
  const menu = useQuery({ queryKey: ['menu-items'], queryFn: () => api.menuItems() });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (menu.data ?? []).filter(
      i =>
        (category === 'all' ||
          (category === 'featured' ? i.isFeatured : i.categoryId === category)) &&
        (!q || i.name.toLowerCase().includes(q) || (i.sku ?? '').toLowerCase().includes(q)),
    );
  }, [menu.data, category, search]);

  const qtyById = useMemo(() => {
    const m: Record<string, number> = {};
    lines.forEach(l => {
      m[l.item.id] = (m[l.item.id] ?? 0) + l.quantity;
    });
    return m;
  }, [lines]);

  const panelWidth = isTablet ? Math.min(400, width * 0.38) : 0;
  const gridWidth = width - panelWidth - spacing.lg * 2;
  const minCard = isTablet ? 170 : 150;
  const columns = Math.max(2, Math.floor((gridWidth + spacing.md) / (minCard + spacing.md)));
  const cardWidth = (gridWidth - spacing.md * (columns - 1)) / columns;

  const openItem = (item: MenuItem) => setSelected(item);

  const header = (
    <View>
      <Row between style={styles.header}>
        <View style={styles.flex}>
          <T variant="h2">{settings?.restaurantName ?? 'Point of Sale'}</T>
          <T variant="muted">{filtered.length} items</T>
        </View>
      </Row>
      {target && (
        <FadeIn style={styles.targetBanner}>
          <Sparkles size={16} color={colors.primary600} />
          <T variant="body" style={styles.flex} color={colors.primary600}>
            Adding items to order #{target.orderNumber}
            {target.tableName ? ` · ${target.tableName}` : ''}
          </T>
          <IconButton icon={X} size={28} bg="transparent" color={colors.primary600} onPress={() => setTarget(null)} label="Cancel adding" />
        </FadeIn>
      )}
      <Input
        icon={Search}
        value={search}
        onChangeText={setSearch}
        placeholder="Search menu…"
        containerStyle={styles.search}
        right={search ? <IconButton icon={X} size={26} bg={colors.surface2} onPress={() => setSearch('')} /> : null}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="All" icon={<Text>🍽️</Text>} selected={category === 'all'} onPress={() => setCategory('all')} count={menu.data?.length} />
        <Chip label="Featured" icon={<Text>⭐</Text>} selected={category === 'featured'} onPress={() => setCategory('featured')} />
        {(cats.data ?? []).map(c => (
          <Chip
            key={c.id}
            label={c.name}
            icon={c.icon ? <Text>{c.icon}</Text> : undefined}
            selected={category === c.id}
            color={c.color ?? colors.primary}
            onPress={() => setCategory(c.id)}
            count={c._count?.items}
          />
        ))}
      </ScrollView>
    </View>
  );

  const grid = (
    <FlatList
      key={columns}
      data={menu.isLoading ? [] : filtered}
      keyExtractor={i => i.id}
      numColumns={columns}
      ListHeaderComponent={header}
      columnWrapperStyle={styles.columnWrap}
      contentContainerStyle={[styles.grid, { paddingBottom: isTablet ? spacing.xl : 110 }]}
      refreshControl={
        <RefreshControl
          refreshing={menu.isRefetching}
          onRefresh={() => {
            menu.refetch();
            cats.refetch();
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
      ListEmptyComponent={
        menu.isLoading ? (
          <Row wrap gap={spacing.md}>
            {Array.from({ length: columns * 3 }).map((_, i) => (
              <Skeleton key={i} width={cardWidth} height={170} r={radius.md} />
            ))}
          </Row>
        ) : (
          <EmptyState
            icon={UtensilsCrossed}
            title={menu.isError ? 'Could not load menu' : 'No items found'}
            subtitle={menu.isError ? 'Check your connection and pull to refresh' : 'Try a different category or search'}
            action={menu.isError ? { label: 'Retry', onPress: () => menu.refetch() } : undefined}
          />
        )
      }
      renderItem={({ item, index }) => (
        <FadeIn index={index}>
          <MenuItemCard item={item} width={cardWidth} inCart={qtyById[item.id] ?? 0} onPress={() => openItem(item)} />
        </FadeIn>
      )}
    />
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.body}>
        <View style={styles.flex}>{grid}</View>
        {isTablet && (
          <View style={[styles.sidePanel, { width: panelWidth }]}>
            <CartPanel onEditLine={setEditing} />
          </View>
        )}
      </View>

      {!isTablet && <CartBar onPress={() => setCartOpen(true)} />}

      {!isTablet && (
        <Sheet visible={cartOpen} onClose={() => setCartOpen(false)} scroll={false} contentStyle={[styles.cartSheet, { height: height * 0.86 }]} maxHeight={0.92}>
          <CartPanel onEditLine={setEditing} onClose={() => setCartOpen(false)} compact />
        </Sheet>
      )}

      <ItemSheet
        item={selected}
        onClose={() => setSelected(null)}
        onAdd={(qty, addonIds, notes) => {
          if (selected) {
            add(selected, qty, addonIds, notes);
          }
          setSelected(null);
        }}
      />
      <ItemSheet
        item={editing?.item ?? null}
        initial={editing ? { quantity: editing.quantity, addonIds: editing.addonIds, notes: editing.notes } : undefined}
        submitLabel="Update"
        onClose={() => setEditing(null)}
        onAdd={(quantity, addonIds, notes) => {
          if (editing) {
            updateLine(editing.key, { quantity, addonIds, notes });
          }
          setEditing(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, flexDirection: 'row' },
  header: { paddingTop: spacing.md, marginBottom: spacing.md },
  targetBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: alpha(colors.primary, 0.3),
    borderRadius: radius.sm,
    paddingLeft: spacing.md,
    paddingVertical: 4,
    marginBottom: spacing.md,
  },
  search: { marginBottom: spacing.md },
  chips: { gap: spacing.sm, paddingBottom: spacing.lg },
  grid: { paddingHorizontal: spacing.lg },
  columnWrap: { gap: spacing.md, marginBottom: spacing.md },
  sidePanel: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.border,
    backgroundColor: colors.surface,
  },
  cartSheet: { paddingHorizontal: 0, paddingVertical: 0 },
});
