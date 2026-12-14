import React, { useMemo, useState } from 'react';
import {
  Image,
  LayoutAnimation,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import {
  Armchair,
  BadgePercent,
  ChefHat,
  CreditCard,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  User as UserIcon,
  UtensilsCrossed,
  X,
} from 'lucide-react-native';
import { api, CreateOrderInput } from '../../api';
import {
  AnimatedNumber,
  Button,
  EmptyState,
  FadeIn,
  IconButton,
  Input,
  PressableScale,
  Row,
  Segmented,
  T,
} from '../../components/ui';
import { toast, useSettings } from '../../hooks';
import { CartLine, lineTotal, lineUnitPrice, useCart } from '../../store/cart';
import { alpha, colors, radius, spacing } from '../../theme';
import type { MenuItem, OrderType } from '../../types';
import { apiError, calcTotals, money } from '../../utils/format';
import { CustomerPickerSheet, TablePickerSheet } from './Pickers';

function CartLineRow({
  line,
  index,
  onEdit,
}: {
  line: CartLine;
  index: number;
  onEdit: (line: CartLine) => void;
}) {
  const { inc, dec, remove } = useCart();
  const addons = line.item.addons.filter(a => line.addonIds.includes(a.id));
  const animate = () => LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
  return (
    <FadeIn direction="right" from={24} index={index % 3}>
      <Pressable onPress={() => onEdit(line)} style={styles.line}>
        {line.item.image ? (
          <Image source={{ uri: line.item.image }} style={styles.lineImg} />
        ) : (
          <View style={[styles.lineImg, styles.lineImgFallback]}>
            <Text>{line.item.category?.icon ?? '🍽️'}</Text>
          </View>
        )}
        <View style={styles.flex}>
          <T variant="title" numberOfLines={1} style={styles.lineName}>{line.item.name}</T>
          {addons.length > 0 && (
            <T variant="caption" numberOfLines={2}>+ {addons.map(a => a.name).join(', ')}</T>
          )}
          {line.notes ? <T variant="caption" color={colors.warning} numberOfLines={1}>“{line.notes}”</T> : null}
          <Row between style={styles.lineBottom}>
            <Text style={styles.linePrice}>{money(lineUnitPrice(line) * line.quantity)}</Text>
            <Row gap={6}>
              <PressableScale
                onPress={() => {
                  if (line.quantity === 1) {
                    animate();
                  }
                  dec(line.key);
                }}
                style={styles.qtyBtn}
                accessibilityLabel="Decrease quantity">
                {line.quantity === 1 ? <Trash2 size={14} color={colors.danger} /> : <Minus size={14} color={colors.text} />}
              </PressableScale>
              <Text style={styles.qty}>{line.quantity}</Text>
              <PressableScale onPress={() => inc(line.key)} style={[styles.qtyBtn, styles.qtyBtnPlus]} accessibilityLabel="Increase quantity">
                <Plus size={14} color={colors.white} />
              </PressableScale>
            </Row>
          </Row>
        </View>
        <Pressable
          hitSlop={8}
          onPress={() => {
            animate();
            remove(line.key);
          }}
          style={styles.removeBtn}
          accessibilityLabel="Remove item">
          <X size={14} color={colors.textMuted} />
        </Pressable>
      </Pressable>
    </FadeIn>
  );
}

export function CartPanel({
  onEditLine,
  onClose,
  compact,
}: {
  onEditLine: (line: CartLine) => void;
  onClose?: () => void;
  compact?: boolean;
}) {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { data: settings } = useSettings();
  const cart = useCart();
  const [tableOpen, setTableOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [code, setCode] = useState('');
  const [validating, setValidating] = useState(false);
  const [busy, setBusy] = useState<'send' | 'charge' | null>(null);

  const subtotal = useMemo(() => cart.lines.reduce((s, l) => s + lineTotal(l), 0), [cart.lines]);
  const totals = calcTotals(subtotal, cart.type, settings, cart.discount);
  const itemCount = cart.lines.reduce((s, l) => s + l.quantity, 0);
  const target = cart.target;
  const discountBelowMin = !!cart.discount && subtotal < Number(cart.discount.minOrder ?? 0);

  const applyCode = async () => {
    if (!code.trim()) {
      return;
    }
    setValidating(true);
    try {
      const res = await api.validateDiscount(code.trim().toUpperCase(), totals.subtotal);
      if (res.valid && res.discount) {
        cart.setDiscount(res.discount);
        toast.success('Discount applied', `${res.discount.name} (−${money(res.discountAmount)})`);
        setCode('');
      } else {
        toast.error('Invalid code', res.message ?? 'This code cannot be applied');
      }
    } catch (e) {
      toast.apiError(e, 'Invalid code');
    } finally {
      setValidating(false);
    }
  };

  const items = () =>
    cart.lines.map(l => ({
      menuItemId: l.item.id,
      quantity: l.quantity,
      notes: l.notes || undefined,
      addonIds: l.addonIds.length ? l.addonIds : undefined,
    }));

  const submit = async (charge: boolean) => {
    if (!cart.lines.length && !(charge && target)) {
      toast.error('Cart is empty');
      return;
    }
    if (cart.type === 'DELIVERY' && !target && !cart.deliveryAddress.trim()) {
      toast.error('Delivery address required');
      return;
    }
    setBusy(charge ? 'charge' : 'send');
    try {
      let orderId: string;
      let orderNumber: number;
      if (target) {
        orderId = target.orderId;
        orderNumber = target.orderNumber;
        if (cart.lines.length) {
          await api.addOrderItems(target.orderId, items());
        }
      } else {
        const body: CreateOrderInput = {
          type: cart.type,
          tableId: cart.type === 'DINE_IN' ? cart.tableId : null,
          customerId: cart.customer?.id ?? null,
          guests: cart.guests,
          notes: cart.notes.trim() || undefined,
          deliveryAddress: cart.type === 'DELIVERY' ? cart.deliveryAddress.trim() : undefined,
          discountCode: cart.discount && !discountBelowMin ? cart.discount.code : undefined,
          items: items(),
        };
        const order = await api.createOrder(body);
        orderId = order.id;
        orderNumber = order.orderNumber;
      }
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['tables'] });
      qc.invalidateQueries({ queryKey: ['kitchen'] });
      qc.invalidateQueries({ queryKey: ['order', orderId] });
      cart.clear();
      onClose?.();
      if (charge) {
        nav.navigate('Payment', { orderId });
      } else {
        toast.success(target ? `Items added to #${orderNumber}` : `Order #${orderNumber} sent`, 'Kitchen has been notified');
        if (target) {
          nav.navigate('OrderDetail', { id: orderId });
        }
      }
    } catch (e) {
      toast.error('Could not submit order', apiError(e));
    } finally {
      setBusy(null);
    }
  };

  const typeOptions: { value: OrderType; label: string; icon: typeof UtensilsCrossed }[] = [
    { value: 'DINE_IN', label: 'Dine in', icon: UtensilsCrossed },
    { value: 'TAKEAWAY', label: 'Takeaway', icon: ShoppingBag },
    { value: 'DELIVERY', label: 'Delivery', icon: Truck },
  ];

  return (
    <View style={styles.panel}>
      <Row between style={styles.panelHeader}>
        <View>
          <T variant="h3">{target ? `Order #${target.orderNumber}` : 'Current order'}</T>
          <T variant="caption">
            {target ? `Adding items${target.tableName ? ` · ${target.tableName}` : ''}` : `${itemCount} item${itemCount === 1 ? '' : 's'}`}
          </T>
        </View>
        <Row gap={spacing.sm}>
          {(cart.lines.length > 0 || target) && (
            <IconButton icon={Trash2} color={colors.danger} size={36} label="Clear cart" onPress={() => { LayoutAnimation.easeInEaseOut(); cart.clear(); }} />
          )}
          {onClose && <IconButton icon={X} size={36} onPress={onClose} label="Close cart" bg={colors.surface2} />}
        </Row>
      </Row>

      {!target && (
        <View style={styles.controls}>
          <Segmented value={cart.type} onChange={cart.setType} options={typeOptions} />
          <Row style={styles.pickers}>
            {cart.type === 'DINE_IN' && (
              <PressableScale style={[styles.picker, cart.tableId && styles.pickerOn]} onPress={() => setTableOpen(true)}>
                <Armchair size={16} color={cart.tableId ? colors.primary600 : colors.textMuted} />
                <T variant="body" numberOfLines={1} style={styles.flexShrink}>{cart.tableName ?? 'Table'}</T>
              </PressableScale>
            )}
            <PressableScale style={[styles.picker, styles.flex, cart.customer && styles.pickerOn]} onPress={() => setCustomerOpen(true)}>
              <UserIcon size={16} color={cart.customer ? colors.primary600 : colors.textMuted} />
              <T variant="body" numberOfLines={1} style={styles.flexShrink}>{cart.customer?.name ?? 'Walk-in customer'}</T>
            </PressableScale>
            {cart.type === 'DINE_IN' && (
              <Row gap={4} style={styles.guests}>
                <Pressable hitSlop={6} onPress={() => cart.setGuests(cart.guests - 1)}><Minus size={14} color={colors.textMuted} /></Pressable>
                <T variant="body" style={styles.bold}>{cart.guests}</T>
                <Pressable hitSlop={6} onPress={() => cart.setGuests(cart.guests + 1)}><Plus size={14} color={colors.textMuted} /></Pressable>
              </Row>
            )}
          </Row>
          {cart.type === 'DELIVERY' && (
            <Input
              value={cart.deliveryAddress}
              onChangeText={cart.setDeliveryAddress}
              placeholder="Delivery address"
              icon={Truck}
              containerStyle={styles.noMb}
            />
          )}
        </View>
      )}

      <ScrollView style={styles.lines} contentContainerStyle={styles.linesContent} keyboardShouldPersistTaps="handled">
        {cart.lines.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title={target ? 'Add more items' : 'Cart is empty'}
            subtitle={target ? 'Tap menu items to add them to this order' : 'Tap a menu item to start an order'}
          />
        ) : (
          cart.lines.map((l, i) => <CartLineRow key={l.key} line={l} index={i} onEdit={onEditLine} />)
        )}
        {!target && cart.lines.length > 0 && (
          <Input
            value={cart.notes}
            onChangeText={cart.setNotes}
            placeholder="Order notes (optional)"
            containerStyle={styles.notes}
          />
        )}
      </ScrollView>

      <View style={styles.summary}>
        {!target && (
          cart.discount ? (
            <Row between style={styles.discountApplied}>
              <Row gap={6}>
                <BadgePercent size={16} color={colors.success} />
                <T variant="body" color={colors.success} style={styles.bold}>
                  {cart.discount.code} {cart.discount.type === 'PERCENT' ? `${cart.discount.value}%` : money(cart.discount.value)}
                </T>
              </Row>
              <Pressable onPress={() => cart.setDiscount(null)} hitSlop={8}>
                <X size={16} color={colors.textMuted} />
              </Pressable>
            </Row>
          ) : (
            <Row style={styles.codeRow}>
              <Input
                value={code}
                onChangeText={setCode}
                placeholder="Discount code"
                autoCapitalize="characters"
                icon={BadgePercent}
                containerStyle={[styles.flex, styles.noMb]}
                onSubmitEditing={applyCode}
              />
              <Button title="Apply" variant="secondary" onPress={applyCode} loading={validating} disabled={!cart.lines.length} />
            </Row>
          )
        )}
        {discountBelowMin && (
          <T variant="caption" color={colors.warning}>
            Minimum order {money(cart.discount?.minOrder ?? 0)} required for this discount
          </T>
        )}
        {!target ? (
          <>
            <SummaryRow label="Subtotal" value={totals.subtotal} />
            {totals.discountAmount > 0 && <SummaryRow label="Discount" value={-totals.discountAmount} color={colors.success} />}
            {totals.serviceCharge > 0 && <SummaryRow label={`Service (${settings?.serviceChargeRate ?? 0}%)`} value={totals.serviceCharge} />}
            <SummaryRow label={`Tax (${settings?.taxRate ?? 0}%)`} value={totals.taxAmount} />
            <Row between style={styles.totalRow}>
              <T variant="h3">Total</T>
              <AnimatedNumber value={totals.total} format={money} style={styles.total} duration={450} />
            </Row>
          </>
        ) : (
          <Row between style={styles.totalRow}>
            <T variant="title">New items subtotal</T>
            <AnimatedNumber value={totals.subtotal} format={money} style={styles.totalSm} duration={450} />
          </Row>
        )}
        <Row style={compact ? undefined : styles.actions}>
          <Button
            title={target ? 'Add items' : 'Send to kitchen'}
            icon={ChefHat}
            variant="dark"
            onPress={() => submit(false)}
            loading={busy === 'send'}
            disabled={!!busy || !cart.lines.length}
            style={styles.flex}
            size="lg"
          />
          <Button
            title="Charge"
            icon={CreditCard}
            onPress={() => submit(true)}
            loading={busy === 'charge'}
            disabled={!!busy || (!cart.lines.length && !target)}
            style={styles.flex}
            size="lg"
          />
        </Row>
      </View>

      <TablePickerSheet
        visible={tableOpen}
        onClose={() => setTableOpen(false)}
        selectedId={cart.tableId}
        onPick={t => {
          cart.setTable(t?.id ?? null, t?.name ?? null);
          if (t && t.status !== 'AVAILABLE') {
            toast.info(`${t.name} is ${t.status.toLowerCase()}`);
          }
          setTableOpen(false);
        }}
      />
      <CustomerPickerSheet
        visible={customerOpen}
        onClose={() => setCustomerOpen(false)}
        onPick={c => {
          cart.setCustomer(c ? { id: c.id, name: c.name, phone: c.phone } : null);
          setCustomerOpen(false);
        }}
      />
    </View>
  );
}

function SummaryRow({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <Row between style={styles.sumRow}>
      <T variant="muted">{label}</T>
      <T variant="body" color={color} style={styles.sumValue}>{money(value)}</T>
    </Row>
  );
}

/** Floating cart summary bar shown on phones. */
export function CartBar({ onPress }: { onPress: () => void; menu?: MenuItem[] }) {
  const { data: settings } = useSettings();
  const lines = useCart(s => s.lines);
  const type = useCart(s => s.type);
  const discount = useCart(s => s.discount);
  const target = useCart(s => s.target);
  const count = lines.reduce((s, l) => s + l.quantity, 0);
  const subtotal = lines.reduce((s, l) => s + lineTotal(l), 0);
  const total = target ? subtotal : calcTotals(subtotal, type, settings, discount).total;
  if (!count && !target) {
    return null;
  }
  return (
    <FadeIn style={styles.barWrap} from={30}>
      <PressableScale onPress={onPress} style={styles.bar}>
        <View style={styles.barCount}>
          <Text style={styles.barCountText}>{count}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={styles.barTitle}>{target ? `Order #${target.orderNumber}` : 'View order'}</Text>
          <Text style={styles.barSub}>{count} item{count === 1 ? '' : 's'}</Text>
        </View>
        <AnimatedNumber value={total} format={money} style={styles.barTotal} duration={400} />
      </PressableScale>
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  bold: { fontWeight: '700' },
  noMb: { marginBottom: 0 },
  panel: { flex: 1, backgroundColor: colors.surface },
  panelHeader: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  controls: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  pickers: { alignItems: 'stretch' },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: 140,
  },
  pickerOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  guests: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    height: 40,
  },
  lines: { flex: 1 },
  linesContent: { padding: spacing.lg, gap: spacing.md },
  line: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  lineImg: { width: 56, height: 56, borderRadius: 12 },
  lineImgFallback: { backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  lineName: { fontSize: 14, paddingRight: 18 },
  lineBottom: { marginTop: 4 },
  linePrice: { fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnPlus: { backgroundColor: colors.primary, borderColor: colors.primary },
  qty: { minWidth: 18, textAlign: 'center', fontWeight: '800', color: colors.text },
  removeBtn: { position: 'absolute', top: 6, right: 6 },
  notes: { marginTop: spacing.sm },
  summary: {
    padding: spacing.lg,
    gap: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  codeRow: { marginBottom: spacing.sm },
  discountApplied: {
    backgroundColor: alpha(colors.success, 0.1),
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginBottom: spacing.sm,
  },
  sumRow: { paddingVertical: 3 },
  sumValue: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  totalRow: { paddingVertical: spacing.sm, marginBottom: spacing.xs },
  total: { fontSize: 24, color: colors.text, fontWeight: '800' },
  totalSm: { fontSize: 18, color: colors.text },
  actions: { marginTop: spacing.xs },
  barWrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.lg },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.sidebar,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    elevation: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  barCount: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barCountText: { color: colors.white, fontWeight: '800' },
  barTitle: { color: colors.white, fontWeight: '700', fontSize: 15 },
  barSub: { color: 'rgba(255,255,255,0.6)', fontSize: 12 },
  barTotal: { color: colors.white, fontSize: 18 },
});
