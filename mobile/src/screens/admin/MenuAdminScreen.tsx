import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Trash2, Utensils, X } from 'lucide-react-native';
import { api } from '../../api';
import { Field, FormSheet } from '../../components/Form';
import { Screen } from '../../components/Screen';
import { Sheet } from '../../components/Sheet';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  FadeIn,
  IconButton,
  Input,
  Row,
  Segmented,
  SkeletonList,
  SwitchRow,
  T,
} from '../../components/ui';
import { confirm, toast } from '../../hooks';
import { colors, radius, spacing } from '../../theme';
import type { Category, MenuItem } from '../../types';
import { money } from '../../utils/format';

const CATEGORY_FIELDS: Field[] = [
  { key: 'name', label: 'Category Name', placeholder: 'e.g. Burgers', required: true },
  { key: 'icon', label: 'Emoji Icon', placeholder: '🍔', half: true },
  { key: 'color', label: 'Hex Color', placeholder: '#F97316', half: true },
  { key: 'sortOrder', label: 'Sort Order', type: 'number', placeholder: '0', half: true },
  { key: 'isActive', label: 'Active', type: 'switch' },
];

interface AddonDraft {
  name: string;
  price: string;
}

export default function MenuAdminScreen() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'items' | 'categories'>('items');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');

  // Category modal state
  const [catOpen, setCatOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  // Item modal state
  const [itemOpen, setItemOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [sku, setSku] = useState('');
  const [image, setImage] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [prepTime, setPrepTime] = useState('10');
  const [isAvailable, setIsAvailable] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isVeg, setIsVeg] = useState(false);
  const [isSpicy, setIsSpicy] = useState(false);
  const [addons, setAddons] = useState<AddonDraft[]>([]);

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'all'],
    queryFn: () => api.categories(true),
  });

  const itemsQuery = useQuery({
    queryKey: ['menu-items', 'admin'],
    queryFn: () => api.menuItems(),
  });

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(it => {
      if (catFilter !== 'ALL' && it.categoryId !== catFilter) {
        return false;
      }
      if (q && !it.name.toLowerCase().includes(q) && !(it.sku ?? '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, catFilter, search]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['categories'] });
    qc.invalidateQueries({ queryKey: ['menu-items'] });
  };

  const saveCatMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      editingCat ? api.updateCategory(editingCat.id, body) : api.createCategory(body),
    onSuccess: () => {
      invalidate();
      toast.success(editingCat ? 'Category updated' : 'Category created');
      setEditingCat(null);
    },
    onError: e => toast.apiError(e, 'Could not save category'),
  });

  const deleteCatMut = useMutation({
    mutationFn: (id: string) => api.deleteCategory(id),
    onSuccess: () => {
      invalidate();
      setCatOpen(false);
      setEditingCat(null);
      toast.success('Category deleted');
    },
    onError: e => toast.apiError(e, 'Could not delete category'),
  });

  const availMut = useMutation({
    mutationFn: ({ id, avail }: { id: string; avail: boolean }) => api.setAvailability(id, avail),
    onSuccess: () => invalidate(),
    onError: e => toast.apiError(e, 'Could not update availability'),
  });

  const saveItemMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      editingItem ? api.updateMenuItem(editingItem.id, body) : api.createMenuItem(body),
    onSuccess: () => {
      invalidate();
      setItemOpen(false);
      setEditingItem(null);
      toast.success(editingItem ? 'Menu item updated' : 'Menu item created');
    },
    onError: e => toast.apiError(e, 'Could not save menu item'),
  });

  const deleteItemMut = useMutation({
    mutationFn: (id: string) => api.deleteMenuItem(id),
    onSuccess: () => {
      invalidate();
      setItemOpen(false);
      setEditingItem(null);
      toast.success('Menu item deleted');
    },
    onError: e => toast.apiError(e, 'Could not delete menu item'),
  });

  const openItemForm = (item: MenuItem | null) => {
    setEditingItem(item);
    setName(item?.name ?? '');
    setDescription(item?.description ?? '');
    setPrice(item ? String(item.price) : '');
    setCost(item ? String(item.cost ?? 0) : '');
    setSku(item?.sku ?? '');
    setImage(item?.image ?? '');
    setCategoryId(item?.categoryId ?? categories[0]?.id ?? '');
    setPrepTime(String(item?.preparationTime ?? 10));
    setIsAvailable(item ? item.isAvailable : true);
    setIsFeatured(item ? item.isFeatured : false);
    setIsVeg(item ? item.isVeg : false);
    setIsSpicy(item ? item.isSpicy : false);
    setAddons(
      (item?.addons ?? []).map(a => ({
        name: a.name,
        price: String(a.price),
      })),
    );
    setItemOpen(true);
  };

  const submitItem = () => {
    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }
    const p = Number(price);
    if (Number.isNaN(p) || p < 0) {
      toast.error('Enter a valid price');
      return;
    }
    if (!categoryId) {
      toast.error('Please choose a category');
      return;
    }
    const parsedAddons = addons
      .filter(a => a.name.trim())
      .map(a => ({ name: a.name.trim(), price: Number(a.price) || 0 }));

    saveItemMut.mutate({
      name: name.trim(),
      description: description.trim() || undefined,
      price: p,
      cost: cost.trim() ? Number(cost) || 0 : undefined,
      sku: sku.trim() || undefined,
      image: image.trim() || undefined,
      categoryId,
      preparationTime: Number(prepTime) || 10,
      isAvailable,
      isFeatured,
      isVeg,
      isSpicy,
      addons: parsedAddons,
    });
  };

  return (
    <Screen
      title="Menu Management"
      subtitle={`${items.length} items · ${categories.length} categories`}
      back
      right={
        <IconButton
          icon={Plus}
          color={colors.white}
          bg={colors.primary}
          label="Add"
          onPress={() => {
            if (tab === 'categories') {
              setEditingCat(null);
              setCatOpen(true);
            } else {
              openItemForm(null);
            }
          }}
        />
      }>
      <View style={styles.top}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'items', label: `Items (${items.length})` },
            { value: 'categories', label: `Categories (${categories.length})` },
          ]}
        />
        {tab === 'items' && (
          <>
            <Input
              icon={Search}
              value={search}
              onChangeText={setSearch}
              placeholder="Search menu items or SKU"
              containerStyle={styles.noMargin}
              right={
                search ? (
                  <IconButton icon={X} size={26} bg={colors.surface2} onPress={() => setSearch('')} />
                ) : null
              }
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}>
              <Chip
                label="All"
                selected={catFilter === 'ALL'}
                onPress={() => setCatFilter('ALL')}
              />
              {categories.map(c => (
                <Chip
                  key={c.id}
                  label={`${c.icon ? `${c.icon} ` : ''}${c.name}`}
                  selected={catFilter === c.id}
                  onPress={() => setCatFilter(c.id)}
                />
              ))}
            </ScrollView>
          </>
        )}
      </View>

      {tab === 'items' ? (
        itemsQuery.isLoading ? (
          <SkeletonList count={6} height={82} />
        ) : (
          <FlatList
            data={filteredItems}
            keyExtractor={i => i.id}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={itemsQuery.isRefetching}
                onRefresh={() => {
                  itemsQuery.refetch();
                }}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
            ListEmptyComponent={
              <EmptyState
                icon={Utensils}
                title="No menu items"
                subtitle="Tap + to add your first dish."
              />
            }
            renderItem={({ item, index }) => (
              <FadeIn index={index}>
                <Card onPress={() => openItemForm(item)} style={styles.itemCard}>
                  <Row gap={spacing.md}>
                    {item.image ? (
                      <Image source={{ uri: item.image }} style={styles.thumb} />
                    ) : (
                      <View style={styles.thumbPlaceholder}>
                        <Text style={styles.emoji}>{item.category?.icon ?? '🍽️'}</Text>
                      </View>
                    )}
                    <View style={styles.flex}>
                      <Row gap={6} wrap>
                        <T variant="title" numberOfLines={1}>
                          {item.name}
                        </T>
                        {item.isFeatured && <Badge label="Featured" color={colors.warning} />}
                      </Row>
                      <T variant="caption" numberOfLines={1}>
                        {item.category?.name ?? 'Uncategorized'}
                        {item.addons.length > 0 ? ` · ${item.addons.length} addons` : ''}
                      </T>
                      <T variant="body" color={colors.primary600} style={styles.bold}>
                        {money(item.price)}
                      </T>
                    </View>
                    <Switch
                      value={item.isAvailable}
                      onValueChange={v => availMut.mutate({ id: item.id, avail: v })}
                      trackColor={{ true: colors.primary, false: colors.border }}
                      thumbColor={colors.white}
                    />
                  </Row>
                </Card>
              </FadeIn>
            )}
          />
        )
      ) : categoriesQuery.isLoading ? (
        <SkeletonList count={6} height={70} />
      ) : (
        <FlatList
          data={categories}
          keyExtractor={c => c.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={categoriesQuery.isRefetching}
              onRefresh={() => {
                categoriesQuery.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={Utensils}
              title="No categories"
              subtitle="Create categories to organize your menu."
            />
          }
          renderItem={({ item, index }) => (
            <FadeIn index={index}>
              <Card
                onPress={() => {
                  setEditingCat(item);
                  setCatOpen(true);
                }}
                style={styles.itemCard}>
                <Row between>
                  <Row gap={spacing.md}>
                    <View
                      style={[
                        styles.catIcon,
                        { backgroundColor: item.color ? `${item.color}22` : colors.primarySoft },
                      ]}>
                      <Text style={styles.emoji}>{item.icon ?? '🍽️'}</Text>
                    </View>
                    <View>
                      <T variant="title">{item.name}</T>
                      <T variant="caption">
                        {item._count?.items ?? 0} items · Order #{item.sortOrder}
                      </T>
                    </View>
                  </Row>
                  <Badge
                    label={item.isActive ? 'Active' : 'Inactive'}
                    color={item.isActive ? colors.success : colors.slate}
                  />
                </Row>
              </Card>
            </FadeIn>
          )}
        />
      )}

      <FormSheet
        visible={catOpen}
        onClose={() => {
          setCatOpen(false);
          setEditingCat(null);
        }}
        title={editingCat ? `Edit ${editingCat.name}` : 'New Category'}
        fields={CATEGORY_FIELDS}
        initial={
          editingCat
            ? (editingCat as unknown as Record<string, unknown>)
            : { sortOrder: categories.length, isActive: true }
        }
        onSubmit={body => saveCatMut.mutateAsync(body)}
        onDelete={
          editingCat
            ? () =>
                confirm(
                  'Delete category',
                  `Delete "${editingCat.name}"? Categories with items cannot be deleted.`,
                  () => deleteCatMut.mutate(editingCat.id),
                  'Delete',
                )
            : undefined
        }
      />

      <Sheet
        visible={itemOpen}
        onClose={() => {
          setItemOpen(false);
          setEditingItem(null);
        }}
        title={editingItem ? `Edit ${editingItem.name}` : 'New Menu Item'}
        footer={
          <Row gap={spacing.sm}>
            {editingItem && (
              <Button
                title="Delete"
                variant="danger"
                icon={Trash2}
                style={styles.flex}
                onPress={() =>
                  confirm(
                    'Delete menu item',
                    `Remove "${editingItem.name}" from the menu?`,
                    () => deleteItemMut.mutate(editingItem.id),
                    'Delete',
                  )
                }
              />
            )}
            <Button
              title={editingItem ? 'Save Changes' : 'Create Item'}
              onPress={submitItem}
              loading={saveItemMut.isPending}
              style={styles.flex2}
            />
          </Row>
        }>
        <Input label="Item Name *" value={name} onChangeText={setName} placeholder="Grilled Salmon" />
        <Input
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Short description..."
          multiline
        />
        <Row gap={spacing.sm}>
          <Input
            label="Price *"
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
            placeholder="14.99"
            containerStyle={styles.flex}
          />
          <Input
            label="Cost"
            value={cost}
            onChangeText={setCost}
            keyboardType="decimal-pad"
            placeholder="5.00"
            containerStyle={styles.flex}
          />
        </Row>
        <Row gap={spacing.sm}>
          <Input
            label="SKU"
            value={sku}
            onChangeText={setSku}
            placeholder="BUR-01"
            containerStyle={styles.flex}
          />
          <Input
            label="Prep Time (min)"
            value={prepTime}
            onChangeText={setPrepTime}
            keyboardType="number-pad"
            placeholder="10"
            containerStyle={styles.flex}
          />
        </Row>
        <Input
          label="Image URL"
          value={image}
          onChangeText={setImage}
          autoCapitalize="none"
          placeholder="https://..."
        />

        <View style={styles.catPick}>
          <T variant="label">Category *</T>
          <Row wrap gap={spacing.sm}>
            {categories.map(c => (
              <Chip
                key={c.id}
                label={`${c.icon ? `${c.icon} ` : ''}${c.name}`}
                selected={categoryId === c.id}
                onPress={() => setCategoryId(c.id)}
              />
            ))}
          </Row>
        </View>

        <SwitchRow label="Available for Order" value={isAvailable} onValueChange={setIsAvailable} />
        <SwitchRow label="Featured Item" value={isFeatured} onValueChange={setIsFeatured} />
        <SwitchRow label="Vegetarian" value={isVeg} onValueChange={setIsVeg} />
        <SwitchRow label="Spicy" value={isSpicy} onValueChange={setIsSpicy} />

        <View style={styles.addonsWrap}>
          <Row between>
            <T variant="label">Addons</T>
            <Button
              title="Add Option"
              size="sm"
              variant="secondary"
              icon={Plus}
              onPress={() => setAddons(s => [...s, { name: '', price: '' }])}
            />
          </Row>
          {addons.map((a, idx) => (
            <Row key={idx} gap={spacing.sm}>
              <Input
                value={a.name}
                onChangeText={t =>
                  setAddons(s => s.map((x, i) => (i === idx ? { ...x, name: t } : x)))
                }
                placeholder="Extra cheese"
                containerStyle={styles.flex2}
              />
              <Input
                value={a.price}
                onChangeText={t =>
                  setAddons(s => s.map((x, i) => (i === idx ? { ...x, price: t } : x)))
                }
                placeholder="1.50"
                keyboardType="decimal-pad"
                containerStyle={styles.flex}
              />
              <IconButton
                icon={Trash2}
                color={colors.danger}
                bg={colors.surface2}
                size={36}
                onPress={() => setAddons(s => s.filter((_, i) => i !== idx))}
              />
            </Row>
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flex2: { flex: 2 },
  bold: { fontWeight: '700' },
  noMargin: { marginBottom: 0 },
  top: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.sm },
  chips: { gap: spacing.sm, paddingVertical: 2 },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 100 },
  itemCard: { padding: spacing.md },
  thumb: { width: 54, height: 54, borderRadius: radius.sm, backgroundColor: colors.surface2 },
  thumbPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 22 },
  catPick: { gap: spacing.sm, marginBottom: spacing.md },
  addonsWrap: { gap: spacing.sm, marginTop: spacing.md },
});
