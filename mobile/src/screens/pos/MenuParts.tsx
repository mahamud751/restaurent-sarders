import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Check, Flame, Leaf, Minus, Plus } from 'lucide-react-native';
import { Sheet } from '../../components/Sheet';
import { Button, Input, PressableScale, Row, T } from '../../components/ui';
import { lineUnitPrice } from '../../store/cart';
import { alpha, colors, radius, shadow, spacing } from '../../theme';
import type { MenuItem } from '../../types';
import { money } from '../../utils/format';

export function MenuItemCard({
  item,
  onPress,
  inCart,
  width,
}: {
  item: MenuItem;
  onPress: () => void;
  inCart: number;
  width: number;
}) {
  const color = item.category?.color ?? colors.primary;
  return (
    <PressableScale
      onPress={onPress}
      disabled={!item.isAvailable}
      accessibilityLabel={`${item.name}, ${money(item.price)}`}
      style={[styles.card, { width }]}>
      <View style={[styles.imageWrap, { backgroundColor: alpha(color, 0.12) }]}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={styles.image} resizeMode="cover" />
        ) : (
          <Text style={styles.emoji}>{item.category?.icon ?? '🍽️'}</Text>
        )}
        <View style={styles.tags}>
          {item.isVeg && (
            <View style={[styles.tag, { backgroundColor: colors.success }]}>
              <Leaf size={11} color={colors.white} />
            </View>
          )}
          {item.isSpicy && (
            <View style={[styles.tag, { backgroundColor: colors.danger }]}>
              <Flame size={11} color={colors.white} />
            </View>
          )}
        </View>
        {inCart > 0 && (
          <View style={styles.qtyBadge}>
            <Text style={styles.qtyBadgeText}>{inCart}</Text>
          </View>
        )}
        {!item.isAvailable && (
          <View style={styles.soldOut}>
            <Text style={styles.soldOutText}>Unavailable</Text>
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        <T variant="title" numberOfLines={1} style={styles.cardName}>{item.name}</T>
        <Row between>
          <Text style={styles.price}>{money(item.price)}</Text>
          {item.addons.length > 0 && <T variant="caption">+{item.addons.length} add-ons</T>}
        </Row>
      </View>
    </PressableScale>
  );
}

export function Stepper({
  value,
  onChange,
  min = 1,
  size = 40,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  size?: number;
}) {
  return (
    <Row gap={spacing.sm} style={styles.stepper}>
      <PressableScale
        onPress={() => onChange(Math.max(min, value - 1))}
        style={[styles.stepBtn, { width: size, height: size }]}
        accessibilityLabel="Decrease">
        <Minus size={18} color={colors.text} />
      </PressableScale>
      <Text style={styles.stepValue}>{value}</Text>
      <PressableScale
        onPress={() => onChange(value + 1)}
        style={[styles.stepBtn, styles.stepBtnPrimary, { width: size, height: size }]}
        accessibilityLabel="Increase">
        <Plus size={18} color={colors.white} />
      </PressableScale>
    </Row>
  );
}

export function ItemSheet({
  item,
  onClose,
  onAdd,
  initial,
  submitLabel = 'Add to order',
}: {
  item: MenuItem | null;
  onClose: () => void;
  onAdd: (qty: number, addonIds: string[], notes: string) => void;
  initial?: { quantity: number; addonIds: string[]; notes: string };
  submitLabel?: string;
}) {
  const [qty, setQty] = useState(1);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (item) {
      setQty(initial?.quantity ?? 1);
      setAddonIds(initial?.addonIds ?? []);
      setNotes(initial?.notes ?? '');
    }
  }, [item, initial]);

  if (!item) {
    return <Sheet visible={false} onClose={onClose}><View /></Sheet>;
  }
  const unit = lineUnitPrice({ item, addonIds });
  const toggle = (id: string) =>
    setAddonIds(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));

  return (
    <Sheet
      visible={!!item}
      onClose={onClose}
      footer={
        <Row gap={spacing.md}>
          <Stepper value={qty} onChange={setQty} />
          <Button
            title={`${submitLabel} · ${money(unit * qty)}`}
            onPress={() => onAdd(qty, addonIds, notes.trim())}
            style={styles.flex}
            size="lg"
          />
        </Row>
      }>
      {item.image ? (
        <Image source={{ uri: item.image }} style={styles.hero} resizeMode="cover" />
      ) : null}
      <Row between style={styles.titleRow}>
        <View style={styles.flex}>
          <T variant="h2">{item.name}</T>
          {item.category ? (
            <T variant="caption">{item.category.icon} {item.category.name} · {item.preparationTime} min</T>
          ) : null}
        </View>
        <Text style={styles.heroPrice}>{money(item.price)}</Text>
      </Row>
      {item.description ? <T variant="muted" style={styles.desc}>{item.description}</T> : null}

      {item.addons.length > 0 && (
        <>
          <T variant="label" style={styles.section}>Add-ons</T>
          <View style={styles.addons}>
            {item.addons.map(a => {
              const on = addonIds.includes(a.id);
              return (
                <PressableScale
                  key={a.id}
                  onPress={() => toggle(a.id)}
                  style={[styles.addon, on && styles.addonOn]}
                  accessibilityState={{ checked: on }}>
                  <View style={[styles.check, on && styles.checkOn]}>
                    {on && <Check size={14} color={colors.white} />}
                  </View>
                  <T variant="body" style={styles.flex}>{a.name}</T>
                  <T variant="body" color={colors.textMuted}>+{money(a.price)}</T>
                </PressableScale>
              );
            })}
          </View>
        </>
      )}
      <T variant="label" style={styles.section}>Notes</T>
      <Input
        value={notes}
        onChangeText={setNotes}
        placeholder="e.g. no onions, extra spicy"
        multiline
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.card,
  },
  imageWrap: { height: 110, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  emoji: { fontSize: 42 },
  tags: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', gap: 4 },
  tag: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  qtyBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: colors.white,
  },
  qtyBadgeText: { color: colors.white, fontWeight: '800', fontSize: 12 },
  soldOut: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  soldOutText: { fontWeight: '800', color: colors.textMuted },
  cardBody: { padding: spacing.md, gap: 4 },
  cardName: { fontSize: 14 },
  price: { fontSize: 15, fontWeight: '800', color: colors.primary600, fontVariant: ['tabular-nums'] },
  stepper: { backgroundColor: colors.surface2, borderRadius: radius.full, padding: 4 },
  stepBtn: {
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnPrimary: { backgroundColor: colors.primary },
  stepValue: { minWidth: 26, textAlign: 'center', fontSize: 17, fontWeight: '800', color: colors.text },
  hero: { width: '100%', height: 190, borderRadius: radius.md, marginBottom: spacing.lg },
  titleRow: { alignItems: 'flex-start' },
  heroPrice: { fontSize: 22, fontWeight: '800', color: colors.primary600 },
  desc: { marginTop: spacing.sm, lineHeight: 20 },
  section: { marginTop: spacing.xl, marginBottom: spacing.sm },
  addons: { gap: spacing.sm },
  addon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addonOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  check: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
