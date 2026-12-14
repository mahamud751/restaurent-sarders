"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  UserPlus,
  User as UserIcon,
  Tag,
  Send,
  CreditCard,
  X,
  Leaf,
  Flame,
  Armchair,
  ReceiptText,
  Users,
  Check,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Card,
  Checkbox,
  Chips,
  CountUp,
  EmptyState,
  Field,
  Input,
  Modal,
  OrderStatusBadge,
  PaymentStatusBadge,
  Select,
  Skeleton,
  SmartImage,
  Tabs,
  Textarea,
} from "@/components/ui";
import { PaymentModal, type PaymentInput } from "@/components/orders/payment-modal";
import { ReceiptModal } from "@/components/orders/receipt";
import { api, getErrorMessage } from "@/lib/api";
import {
  DEFAULT_SETTINGS,
  qk,
  useCategories,
  useMenuItems,
  useMoney,
  useSettings,
  useTables,
} from "@/lib/queries";
import { calcTotals } from "@/lib/totals";
import { useDebounce } from "@/lib/hooks";
import { lineTotal, lineUnitPrice, useCart, type CartAddon } from "@/store/cart";
import { ORDER_TYPES, orderTypeLabel } from "@/lib/constants";
import { cn, round2 } from "@/lib/utils";
import type { Customer, DiscountValidation, MenuItem, Order, OrderType, Paginated } from "@/lib/types";

function PosInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const money = useMoney();

  const { data: settingsData } = useSettings();
  const settings = settingsData ?? DEFAULT_SETTINGS;
  const { data: categories = [] } = useCategories(false);
  const { data: tables = [] } = useTables();

  const cart = useCart();

  // Filters
  const [categoryId, setCategoryId] = useState("ALL");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 180);

  // Modals
  const [customItem, setCustomItem] = useState<MenuItem | null>(null);
  const [customAddons, setCustomAddons] = useState<string[]>([]);
  const [customQty, setCustomQty] = useState(1);
  const [customNotes, setCustomNotes] = useState("");

  const [customerOpen, setCustomerOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const debouncedCustSearch = useDebounce(customerSearch, 200);
  const [quickCustName, setQuickCustName] = useState("");
  const [quickCustPhone, setQuickCustPhone] = useState("");

  const [activeOrdersOpen, setActiveOrdersOpen] = useState(false);
  const [discountCode, setDiscountCode] = useState("");
  const [validatingDiscount, setValidatingDiscount] = useState(false);

  const [payOpen, setPayOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // URL param sync (?tableId=... or ?orderId=...)
  const urlTableId = searchParams.get("tableId");
  const urlOrderId = searchParams.get("orderId");

  useEffect(() => {
    if (urlOrderId) {
      cart.setActiveOrder(urlOrderId);
    } else if (urlTableId) {
      cart.setActiveOrder(null);
      cart.setOrderType("DINE_IN");
      cart.setTable(urlTableId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlTableId, urlOrderId]);

  const { data: menuItems = [], isLoading: menuLoading } = useMenuItems({
    categoryId: categoryId === "ALL" ? undefined : categoryId,
    search: debouncedSearch || undefined,
    available: true,
  });

  const { data: activeOrder } = useQuery({
    queryKey: qk.order(cart.activeOrderId ?? ""),
    queryFn: async () => (await api.get<Order>(`/orders/${cart.activeOrderId}`)).data,
    enabled: !!cart.activeOrderId,
  });

  const { data: activeOrders = [] } = useQuery({
    queryKey: qk.activeOrders,
    queryFn: async () => (await api.get<Order[]>("/orders/active")).data,
  });

  const { data: customersPage } = useQuery({
    queryKey: qk.customers({ search: debouncedCustSearch, limit: 15 }),
    queryFn: async () =>
      (
        await api.get<Paginated<Customer>>("/customers", {
          params: { search: debouncedCustSearch || undefined, limit: 15 },
        })
      ).data,
    enabled: customerOpen,
  });

  const cartSubtotal = useMemo(() => round2(cart.lines.reduce((s, l) => s + lineTotal(l), 0)), [cart.lines]);
  const totals = useMemo(
    () =>
      calcTotals({
        subtotal: cartSubtotal,
        type: cart.orderType,
        discount: cart.discount,
        settings,
      }),
    [cartSubtotal, cart.orderType, cart.discount, settings],
  );

  const openCustomize = (item: MenuItem) => {
    setCustomItem(item);
    setCustomAddons([]);
    setCustomQty(1);
    setCustomNotes("");
  };

  const quickAdd = (item: MenuItem) => {
    if (item.addons.length > 0) {
      openCustomize(item);
      return;
    }
    cart.addLine({
      menuItemId: item.id,
      name: item.name,
      image: item.image,
      basePrice: Number(item.price),
      addons: [],
      quantity: 1,
      notes: "",
    });
  };

  const confirmCustomize = () => {
    if (!customItem) return;
    const addons: CartAddon[] = customItem.addons
      .filter((a) => customAddons.includes(a.id))
      .map((a) => ({ id: a.id, name: a.name, price: Number(a.price) }));
    cart.addLine({
      menuItemId: customItem.id,
      name: customItem.name,
      image: customItem.image,
      basePrice: Number(customItem.price),
      addons,
      quantity: customQty,
      notes: customNotes.trim(),
    });
    setCustomItem(null);
  };

  const applyDiscount = async () => {
    const code = discountCode.trim().toUpperCase();
    if (!code) return;
    setValidatingDiscount(true);
    try {
      const { data } = await api.get<DiscountValidation>(`/discounts/validate/${encodeURIComponent(code)}`, {
        params: { subtotal: cartSubtotal },
      });
      if (!data.valid || !data.discount) {
        toast.error(data.message ?? "Invalid discount code");
        return;
      }
      cart.setDiscount({
        code: data.discount.code,
        type: data.discount.type,
        value: Number(data.discount.value),
        minOrder: Number(data.discount.minOrder ?? 0),
      });
      setDiscountCode("");
      toast.success(`Applied ${data.discount.code}`);
    } catch (e) {
      toast.error(getErrorMessage(e, "Could not validate code"));
    } finally {
      setValidatingDiscount(false);
    }
  };

  const createCustomer = useMutation({
    mutationFn: async () =>
      (
        await api.post<Customer>("/customers", {
          name: quickCustName.trim(),
          phone: quickCustPhone.trim() || undefined,
        })
      ).data,
    onSuccess: (c) => {
      cart.setCustomer({ id: c.id, name: c.name, phone: c.phone });
      setQuickCustName("");
      setQuickCustPhone("");
      setCustomerOpen(false);
      qc.invalidateQueries({ queryKey: ["customers"] });
      toast.success(`Customer ${c.name} added`);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["orders"] });
    qc.invalidateQueries({ queryKey: ["tables"] });
    qc.invalidateQueries({ queryKey: ["reports"] });
  };

  const buildOrderItems = () =>
    cart.lines.map((l) => ({
      menuItemId: l.menuItemId,
      quantity: l.quantity,
      notes: l.notes || undefined,
      addonIds: l.addons.map((a) => a.id),
    }));

  const sendToKitchen = useMutation({
    mutationFn: async () => {
      if (cart.activeOrderId) {
        if (!cart.lines.length) throw new Error("Add at least one new item");
        return (
          await api.post<Order>(`/orders/${cart.activeOrderId}/items`, {
            items: buildOrderItems(),
          })
        ).data;
      }
      if (!cart.lines.length) throw new Error("Cart is empty");
      return (
        await api.post<Order>("/orders", {
          type: cart.orderType,
          tableId: cart.orderType === "DINE_IN" ? cart.tableId : null,
          customerId: cart.customer?.id ?? null,
          guests: cart.orderType === "DINE_IN" ? cart.guests : 1,
          notes: cart.notes.trim() || undefined,
          deliveryAddress: cart.orderType === "DELIVERY" ? cart.deliveryAddress.trim() || undefined : undefined,
          discountCode: cart.discount?.code ?? undefined,
          items: buildOrderItems(),
        })
      ).data;
    },
    onSuccess: (order) => {
      toast.success(
        cart.activeOrderId ? `Added items to Order #${order.orderNumber}` : `Order #${order.orderNumber} sent to kitchen`,
      );
      if (cart.activeOrderId) {
        cart.lines.forEach((l) => cart.removeLine(l.key));
      } else {
        cart.clear();
        if (urlTableId || urlOrderId) router.replace("/admin/pos");
      }
      invalidateAll();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const handleChargeSubmit = async (payments: PaymentInput[]) => {
    try {
      let order: Order;
      if (cart.activeOrderId && activeOrder) {
        if (cart.lines.length > 0) {
          await api.post<Order>(`/orders/${cart.activeOrderId}/items`, { items: buildOrderItems() });
        }
        let latest = activeOrder;
        for (const p of payments) {
          latest = (await api.post<Order>(`/orders/${cart.activeOrderId}/payments`, p)).data;
        }
        order = latest;
      } else {
        const [first, ...rest] = payments;
        order = (
          await api.post<Order>("/orders", {
            type: cart.orderType,
            tableId: cart.orderType === "DINE_IN" ? cart.tableId : null,
            customerId: cart.customer?.id ?? null,
            guests: cart.orderType === "DINE_IN" ? cart.guests : 1,
            notes: cart.notes.trim() || undefined,
            deliveryAddress: cart.orderType === "DELIVERY" ? cart.deliveryAddress.trim() || undefined : undefined,
            discountCode: cart.discount?.code ?? undefined,
            items: buildOrderItems(),
            payment: first,
          })
        ).data;
        for (const p of rest) {
          order = (await api.post<Order>(`/orders/${order.id}/payments`, p)).data;
        }
      }

      toast.success(`Payment recorded for Order #${order.orderNumber}`);
      setPayOpen(false);
      setReceiptOrder(order);
      cart.clear();
      if (urlTableId || urlOrderId) router.replace("/admin/pos");
      invalidateAll();
    } catch (e) {
      toast.error(getErrorMessage(e, "Checkout failed"));
    }
  };

  const activeBalanceDue = activeOrder
    ? round2(Math.max(activeOrder.total + (cart.lines.length ? totals.total : 0) - activeOrder.paidAmount, 0))
    : totals.total;
  const activeTotal = activeOrder ? round2(activeOrder.total + (cart.lines.length ? totals.total : 0)) : totals.total;

  const chipItems = useMemo(
    () => [
      { value: "ALL", label: "All", icon: "🍽️" },
      ...categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon ?? undefined })),
    ],
    [categories],
  );

  const itemCount = cart.lines.reduce((s, l) => s + l.quantity, 0);

  const cartPanel = (
    <div className="flex h-full flex-col bg-surface">
      {/* Cart Header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-primary" />
          <h2 className="text-base font-extrabold tracking-tight">
            {activeOrder ? `Order #${activeOrder.orderNumber}` : "Current Order"}
          </h2>
          {itemCount > 0 && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-white tabular">{itemCount}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {activeOrder && (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                cart.clear();
                router.replace("/admin/pos");
              }}
            >
              New Order
            </Button>
          )}
          {!activeOrder && cart.lines.length > 0 && (
            <Button size="xs" variant="ghost" className="text-danger" onClick={() => cart.clear()}>
              Clear
            </Button>
          )}
          <button
            type="button"
            onClick={() => setMobileCartOpen(false)}
            className="rounded-lg p-1.5 text-muted hover:bg-surface-2 lg:hidden"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Active Order Banner OR Order Metadata */}
      <div className="space-y-3 border-b border-border px-4 py-3">
        {activeOrder ? (
          <div className="space-y-2 rounded-xl border border-primary/25 bg-primary-soft/60 p-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <OrderStatusBadge status={activeOrder.status} />
                <PaymentStatusBadge status={activeOrder.paymentStatus} />
              </div>
              <Button size="xs" variant="outline" onClick={() => setReceiptOrder(activeOrder)}>
                <Printer className="h-3.5 w-3.5" /> Receipt
              </Button>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted">
              <span>{orderTypeLabel[activeOrder.type]}</span>
              {activeOrder.table && <span>Table {activeOrder.table.name}</span>}
              {activeOrder.customer && <span>{activeOrder.customer.name}</span>}
              <span>{activeOrder.items.length} existing items</span>
            </div>
          </div>
        ) : (
          <>
            <Tabs<OrderType>
              size="sm"
              className="w-full justify-between"
              value={cart.orderType}
              onChange={cart.setOrderType}
              items={ORDER_TYPES.map((t) => ({ value: t, label: orderTypeLabel[t] }))}
            />

            <div className="grid grid-cols-2 gap-2">
              {cart.orderType === "DINE_IN" && (
                <>
                  <Select
                    aria-label="Select table"
                    value={cart.tableId ?? ""}
                    onChange={(e) => cart.setTable(e.target.value || null)}
                    className="h-9 text-xs"
                  >
                    <option value="">Select Table…</option>
                    {tables
                      .filter((t) => t.isActive)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.area}) {t.status !== "AVAILABLE" ? `· ${t.status}` : ""}
                        </option>
                      ))}
                  </Select>
                  <div className="flex h-9 items-center justify-between rounded-[10px] border border-border bg-surface px-2.5 text-xs">
                    <span className="inline-flex items-center gap-1 text-muted">
                      <Users className="h-3.5 w-3.5" /> Guests
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => cart.setGuests(cart.guests - 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-md bg-surface-2 hover:bg-border"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-4 text-center font-bold tabular">{cart.guests}</span>
                      <button
                        type="button"
                        onClick={() => cart.setGuests(cart.guests + 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-md bg-surface-2 hover:bg-border"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => setCustomerOpen(true)}
                className={cn(
                  "flex h-9 items-center justify-between gap-2 rounded-[10px] border border-border bg-surface px-3 text-xs font-semibold transition hover:border-primary/50",
                  cart.orderType !== "DINE_IN" && "col-span-2",
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  <UserIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate">{cart.customer ? cart.customer.name : "Walk-in Customer"}</span>
                </span>
                {cart.customer ? (
                  <X
                    className="h-3.5 w-3.5 shrink-0 text-muted hover:text-danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      cart.setCustomer(null);
                    }}
                  />
                ) : (
                  <Plus className="h-3.5 w-3.5 shrink-0 text-muted" />
                )}
              </button>

              {cart.orderType === "DINE_IN" && (
                <Input
                  placeholder="Order notes…"
                  value={cart.notes}
                  onChange={(e) => cart.setNotes(e.target.value)}
                  className="h-9 text-xs"
                />
              )}
            </div>

            {cart.orderType === "DELIVERY" && (
              <Input
                placeholder="Delivery address…"
                value={cart.deliveryAddress}
                onChange={(e) => cart.setDeliveryAddress(e.target.value)}
                className="h-9 text-xs"
              />
            )}
          </>
        )}
      </div>

      {/* Cart Lines */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {activeOrder && activeOrder.items.length > 0 && (
          <div className="mb-3 space-y-1.5">
            <p className="px-1 text-[11px] font-bold tracking-wider text-muted uppercase">
              Already on Order ({activeOrder.items.length})
            </p>
            {activeOrder.items
              .filter((i) => i.status !== "CANCELLED")
              .map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between rounded-xl bg-surface-2/60 px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium">
                    <span className="mr-1 font-bold tabular">{it.quantity}×</span>
                    {it.name}
                  </span>
                  <span className="shrink-0 font-bold tabular">{money(it.total)}</span>
                </div>
              ))}
          </div>
        )}

        {cart.lines.length === 0 ? (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center text-center text-muted">
            <ShoppingBag className="mb-2 h-8 w-8 opacity-40" />
            <p className="text-sm font-semibold">
              {activeOrder ? "Tap items to append to this order" : "Your cart is empty"}
            </p>
            <p className="mt-0.5 text-xs">Tap any dish on the left to add it.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {activeOrder && (
              <p className="px-1 text-[11px] font-bold tracking-wider text-primary uppercase">New Items to Add</p>
            )}
            <AnimatePresence initial={false}>
              {cart.lines.map((line) => (
                <motion.div
                  key={line.key}
                  layout
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24, height: 0 }}
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                  className="rounded-xl border border-border bg-bg p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{line.name}</p>
                      {line.addons.length > 0 && (
                        <p className="mt-0.5 text-[11px] text-muted">
                          + {line.addons.map((a) => a.name).join(", ")}
                        </p>
                      )}
                      {line.notes && (
                        <p className="mt-0.5 text-[11px] text-amber-600 italic dark:text-amber-400">“{line.notes}”</p>
                      )}
                    </div>
                    <span className="shrink-0 text-sm font-extrabold tabular">{money(lineTotal(line))}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-[11px] text-muted tabular">{money(lineUnitPrice(line))} each</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => cart.setQty(line.key, line.quantity - 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface hover:border-primary"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-extrabold tabular">{line.quantity}</span>
                      <button
                        type="button"
                        onClick={() => cart.setQty(line.key, line.quantity + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface hover:border-primary"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => cart.removeLine(line.key)}
                        className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-danger"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Discount & Totals */}
      <div className="space-y-3 border-t border-border bg-surface-2/40 p-4">
        {!activeOrder && (
          <div className="flex gap-2">
            {cart.discount ? (
              <div className="flex flex-1 items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" /> {cart.discount.code} (
                  {cart.discount.type === "PERCENT" ? `${cart.discount.value}%` : money(cart.discount.value)})
                </span>
                <button type="button" onClick={() => cart.setDiscount(null)} aria-label="Remove discount">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <>
                <Input
                  icon={<Tag />}
                  placeholder="Promo code (e.g. WELCOME10)"
                  value={discountCode}
                  onChange={(e) => setDiscountCode(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && applyDiscount()}
                  className="h-9 text-xs"
                />
                <Button size="sm" variant="outline" loading={validatingDiscount} onClick={applyDiscount}>
                  Apply
                </Button>
              </>
            )}
          </div>
        )}

        <div className="space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-muted">Subtotal</span>
            <span className="font-semibold tabular">
              {money(activeOrder ? activeOrder.subtotal + cartSubtotal : totals.subtotal)}
            </span>
          </div>
          {totals.discountAmount > 0 && !activeOrder && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>Discount</span>
              <span className="font-semibold tabular">-{money(totals.discountAmount)}</span>
            </div>
          )}
          {(activeOrder ? activeOrder.serviceCharge : totals.serviceCharge) > 0 && (
            <div className="flex justify-between">
              <span className="text-muted">Service ({settings.serviceChargeRate}%)</span>
              <span className="font-semibold tabular">
                {money(activeOrder ? activeOrder.serviceCharge : totals.serviceCharge)}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted">Tax ({settings.taxRate}%)</span>
            <span className="font-semibold tabular">
              {money(activeOrder ? activeOrder.taxAmount + totals.taxAmount : totals.taxAmount)}
            </span>
          </div>
          <div className="flex items-baseline justify-between border-t border-border pt-2 text-base font-extrabold">
            <span>{activeOrder ? "Balance Due" : "Total"}</span>
            <span className="text-xl text-primary">
              <CountUp value={activeOrder ? activeBalanceDue : totals.total} format={(n) => money(n)} duration={0.4} />
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="lg"
            disabled={cart.lines.length === 0}
            loading={sendToKitchen.isPending}
            onClick={() => sendToKitchen.mutate()}
          >
            <Send className="h-4 w-4" /> {activeOrder ? "Add Items" : "Send Kitchen"}
          </Button>
          <Button
            size="lg"
            disabled={!activeOrder ? cart.lines.length === 0 : activeBalanceDue <= 0.009}
            onClick={() => setPayOpen(true)}
          >
            <CreditCard className="h-4 w-4" /> Charge
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-full flex-col lg:flex-row">
      {/* Left: Menu Browser */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="space-y-3 border-b border-border bg-surface/80 px-4 py-3 backdrop-blur-sm sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-[200px] flex-1">
              <Input
                icon={<Search />}
                placeholder="Search menu items…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => setActiveOrdersOpen(true)}>
              <ReceiptText className="h-4 w-4" /> Active ({activeOrders.length})
            </Button>
            <Button
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileCartOpen(true)}
            >
              <ShoppingBag className="h-4 w-4" /> Cart ({itemCount})
            </Button>
          </div>
          <Chips value={categoryId} onChange={setCategoryId} items={chipItems} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {menuLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="h-48 rounded-2xl" />
              ))}
            </div>
          ) : menuItems.length === 0 ? (
            <EmptyState
              title="No items found"
              description="Try another category or search term."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setCategoryId("ALL");
                    setSearch("");
                  }}
                >
                  Show All Items
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {menuItems.map((item, idx) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx, 12) * 0.02, duration: 0.22 }}
                >
                  <Card
                    hover
                    onClick={() => quickAdd(item)}
                    className="group flex h-full cursor-pointer flex-col overflow-hidden active:scale-[0.98]"
                  >
                    <div className="relative h-28 w-full overflow-hidden sm:h-32">
                      <SmartImage
                        src={item.image}
                        alt={item.name}
                        className="transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute top-2 left-2 flex gap-1">
                        {item.isVeg && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                            <Leaf className="h-3 w-3" />
                          </span>
                        )}
                        {item.isSpicy && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white shadow">
                            <Flame className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      {item.addons.length > 0 && (
                        <span className="absolute right-2 bottom-2 rounded-full bg-slate-950/70 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                          +{item.addons.length} add-ons
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-3">
                      <p className="line-clamp-2 text-xs font-bold sm:text-sm">{item.name}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-sm font-extrabold text-primary tabular">{money(item.price)}</span>
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary transition group-hover:bg-primary group-hover:text-white">
                          <Plus className="h-4 w-4" />
                        </span>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Desktop Cart */}
      <aside className="hidden w-[390px] shrink-0 border-l border-border xl:w-[420px] lg:block">{cartPanel}</aside>

      {/* Mobile Cart Modal */}
      <Modal open={mobileCartOpen} onClose={() => setMobileCartOpen(false)} size="md" hideClose bodyClassName="p-0">
        <div className="h-[82dvh]">{cartPanel}</div>
      </Modal>

      {/* Item Customization Modal */}
      <Modal
        open={!!customItem}
        onClose={() => setCustomItem(null)}
        title={customItem?.name}
        description={customItem?.description ?? undefined}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCustomItem(null)}>
              Cancel
            </Button>
            <Button onClick={confirmCustomize}>
              Add to Cart ·{" "}
              {customItem &&
                money(
                  (Number(customItem.price) +
                    customItem.addons
                      .filter((a) => customAddons.includes(a.id))
                      .reduce((s, a) => s + Number(a.price), 0)) *
                    customQty,
                )}
            </Button>
          </>
        }
      >
        {customItem && (
          <div className="space-y-5">
            {customItem.addons.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-wider text-muted uppercase">Add-ons</p>
                <div className="space-y-2">
                  {customItem.addons.map((addon) => {
                    const checked = customAddons.includes(addon.id);
                    return (
                      <div
                        key={addon.id}
                        className={cn(
                          "flex items-center justify-between rounded-xl border px-3 py-2.5 transition",
                          checked ? "border-primary bg-primary-soft/50" : "border-border",
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          onChange={(e) =>
                            setCustomAddons((prev) =>
                              e.target.checked ? [...prev, addon.id] : prev.filter((id) => id !== addon.id),
                            )
                          }
                          label={addon.name}
                        />
                        <span className="text-xs font-bold text-primary tabular">+{money(addon.price)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
              <span className="text-sm font-semibold">Quantity</span>
              <div className="flex items-center gap-3">
                <Button size="icon-sm" variant="outline" onClick={() => setCustomQty((q) => Math.max(1, q - 1))}>
                  <Minus className="h-4 w-4" />
                </Button>
                <span className="w-6 text-center text-base font-extrabold tabular">{customQty}</span>
                <Button size="icon-sm" variant="outline" onClick={() => setCustomQty((q) => q + 1)}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <Field label="Special Instructions">
              {(id) => (
                <Textarea
                  id={id}
                  placeholder="No onion, extra crispy, sauce on the side…"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                />
              )}
            </Field>
          </div>
        )}
      </Modal>

      {/* Customer Picker & Quick-Add Modal */}
      <Modal open={customerOpen} onClose={() => setCustomerOpen(false)} title="Select Customer" size="md">
        <div className="space-y-4">
          <Input
            icon={<Search />}
            placeholder="Search by name or phone…"
            value={customerSearch}
            onChange={(e) => setCustomerSearch(e.target.value)}
          />

          <div className="max-h-52 space-y-1.5 overflow-y-auto">
            {(customersPage?.data ?? []).map((c) => {
              const selected = cart.customer?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    cart.setCustomer({ id: c.id, name: c.name, phone: c.phone });
                    setCustomerOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition",
                    selected ? "border-primary bg-primary-soft/60" : "border-border hover:bg-surface-2/60",
                  )}
                >
                  <div>
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-xs text-muted">
                      {c.phone ?? c.email ?? "No contact"} · {c.loyaltyPoints} pts
                    </p>
                  </div>
                  {selected && <Check className="h-4 w-4 text-primary" />}
                </button>
              );
            })}
          </div>

          <div className="border-t border-border pt-4">
            <p className="mb-2.5 text-xs font-bold tracking-wider text-muted uppercase">Quick Add Customer</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input placeholder="Full name *" value={quickCustName} onChange={(e) => setQuickCustName(e.target.value)} />
              <Input placeholder="Phone" value={quickCustPhone} onChange={(e) => setQuickCustPhone(e.target.value)} />
            </div>
            <Button
              size="sm"
              className="mt-2.5"
              disabled={!quickCustName.trim()}
              loading={createCustomer.isPending}
              onClick={() => createCustomer.mutate()}
            >
              <UserPlus className="h-4 w-4" /> Save & Select
            </Button>
          </div>
        </div>
      </Modal>

      {/* Active Orders Switcher Modal */}
      <Modal open={activeOrdersOpen} onClose={() => setActiveOrdersOpen(false)} title="Active Orders" size="md">
        {activeOrders.length === 0 ? (
          <EmptyState icon={ReceiptText} title="No active orders" description="All tables and orders are settled." />
        ) : (
          <div className="space-y-2">
            {activeOrders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  cart.setActiveOrder(o.id);
                  setActiveOrdersOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl border border-border p-3.5 text-left transition hover:border-primary/50 hover:bg-surface-2/60"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold tabular">#{o.orderNumber}</span>
                    <OrderStatusBadge status={o.status} />
                    <PaymentStatusBadge status={o.paymentStatus} />
                  </div>
                  <p className="mt-1 flex items-center gap-2 text-xs text-muted">
                    <span>{orderTypeLabel[o.type]}</span>
                    {o.table && (
                      <span className="inline-flex items-center gap-1">
                        <Armchair className="h-3 w-3" /> {o.table.name}
                      </span>
                    )}
                    <span>{o.items.length} items</span>
                  </p>
                </div>
                <span className="text-base font-extrabold text-primary tabular">{money(o.total)}</span>
              </button>
            ))}
          </div>
        )}
      </Modal>

      <PaymentModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        amountDue={activeBalanceDue}
        total={activeTotal}
        alreadyPaid={activeOrder?.paidAmount ?? 0}
        title={activeOrder ? `Charge Order #${activeOrder.orderNumber}` : "Charge Order"}
        onSubmit={handleChargeSubmit}
      />

      <ReceiptModal order={receiptOrder} open={!!receiptOrder} onClose={() => setReceiptOrder(null)} />
    </div>
  );
}

export default function PosPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <Skeleton className="h-[75dvh] w-full rounded-2xl" />
        </div>
      }
    >
      <PosInner />
    </Suspense>
  );
}
