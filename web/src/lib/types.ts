export type Role = "ADMIN" | "MANAGER" | "CASHIER" | "WAITER" | "KITCHEN";
export type TableStatus = "AVAILABLE" | "OCCUPIED" | "RESERVED" | "CLEANING";
export type OrderType = "DINE_IN" | "TAKEAWAY" | "DELIVERY";
export type OrderStatus = "PENDING" | "PREPARING" | "READY" | "SERVED" | "COMPLETED" | "CANCELLED";
export type OrderItemStatus = "PENDING" | "PREPARING" | "READY" | "SERVED" | "CANCELLED";
export type PaymentStatus = "UNPAID" | "PARTIAL" | "PAID" | "REFUNDED";
export type PaymentMethod = "CASH" | "CARD" | "MOBILE";
export type ReservationStatus = "PENDING" | "CONFIRMED" | "SEATED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
export type DiscountType = "PERCENT" | "FIXED";
export type StockMovementType = "IN" | "OUT" | "ADJUSTMENT" | "WASTE";

export interface Paginated<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
  avatar: string | null;
  isActive: boolean;
  hasPin: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  stats?: { ordersCount: number; salesTotal: number };
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface Category {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  image: string | null;
  sortOrder: number;
  isActive: boolean;
  _count?: { items: number };
}

export interface MenuAddon {
  id: string;
  name: string;
  price: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  cost: number;
  image: string | null;
  sku: string | null;
  categoryId: string;
  category?: { id: string; name: string; color: string | null; icon: string | null };
  isAvailable: boolean;
  isFeatured: boolean;
  isVeg: boolean;
  isSpicy: boolean;
  preparationTime: number;
  addons: MenuAddon[];
}

export interface ActiveOrderSummary {
  id: string;
  orderNumber: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  itemsCount: number;
}

export interface DiningTable {
  id: string;
  name: string;
  capacity: number;
  area: string;
  status: TableStatus;
  posX: number;
  posY: number;
  isActive: boolean;
  activeOrder?: ActiveOrderSummary | null;
}

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  loyaltyPoints: number;
  totalSpent: number;
  visits: number;
  createdAt: string;
  orders?: Order[];
}

export interface OrderItem {
  id: string;
  menuItemId: string | null;
  name: string;
  price: number;
  quantity: number;
  addons: { id: string; name: string; price: number }[] | null;
  notes: string | null;
  status: OrderItemStatus;
  total: number;
  createdAt: string;
}

export interface Payment {
  id: string;
  amount: number;
  tendered: number;
  change: number;
  method: PaymentMethod;
  reference: string | null;
  createdAt: string;
  receivedBy?: { id: string; name: string };
}

export interface Order {
  id: string;
  orderNumber: number;
  type: OrderType;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  guests: number;
  subtotal: number;
  discountAmount: number;
  serviceCharge: number;
  taxAmount: number;
  total: number;
  paidAmount: number;
  notes: string | null;
  deliveryAddress: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  table: { id: string; name: string } | null;
  customer: { id: string; name: string; phone: string | null } | null;
  user: { id: string; name: string; role: Role } | null;
  discount: { id: string; code: string; type: DiscountType; value: number } | null;
  items: OrderItem[];
  payments: Payment[];
}

export interface Reservation {
  id: string;
  customerName: string;
  phone: string;
  email: string | null;
  partySize: number;
  dateTime: string;
  status: ReservationStatus;
  notes: string | null;
  tableId: string | null;
  table?: { id: string; name: string; area?: string; capacity?: number } | null;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  type: StockMovementType;
  quantity: number;
  note: string | null;
  createdAt: string;
  user?: { id: string; name: string } | null;
}

export interface InventoryItem {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  minQuantity: number;
  costPerUnit: number;
  supplier: string | null;
  isLowStock?: boolean;
  createdAt: string;
  updatedAt: string;
  movements?: StockMovement[];
}

export interface Discount {
  id: string;
  name: string;
  code: string;
  type: DiscountType;
  value: number;
  minOrder: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface DiscountValidation {
  valid: boolean;
  discount?: Discount;
  discountAmount: number;
  message?: string;
}

export interface Expense {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  note: string | null;
  user?: { id: string; name: string } | null;
  createdAt: string;
}

export interface Settings {
  id: string;
  restaurantName: string;
  tagline: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  currency: string;
  currencySymbol: string;
  taxRate: number;
  serviceChargeRate: number;
  loyaltyRate: number;
  receiptFooter: string | null;
  logo: string | null;
  updatedAt?: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: unknown;
  createdAt: string;
  user: { id: string; name: string; role: Role } | null;
}

export interface DashboardData {
  todaySales: number;
  todayOrders: number;
  avgOrderValue: number;
  activeOrders: number;
  occupiedTables: number;
  totalTables: number;
  lowStockCount: number;
  pendingReservations: number;
  salesChange: number;
  ordersChange: number;
  recentOrders: Order[];
  topItems: { menuItemId: string; name: string; quantity: number; revenue: number }[];
  hourlySales: { hour: number; sales: number; orders: number }[];
}

export interface SalesReport {
  summary: {
    grossSales: number;
    netSales: number;
    tax: number;
    discounts: number;
    serviceCharge: number;
    orders: number;
    avgOrderValue: number;
    expenses: number;
    profit: number;
  };
  series: { date: string; sales: number; orders: number }[];
}

export interface TopItemRow {
  menuItemId: string;
  name: string;
  category: string;
  quantity: number;
  revenue: number;
}
export interface CategoryRow {
  categoryId: string;
  name: string;
  color: string | null;
  quantity: number;
  revenue: number;
}
export interface PaymentMethodRow {
  method: PaymentMethod;
  count: number;
  amount: number;
}
export interface StaffRow {
  userId: string;
  name: string;
  role: Role;
  orders: number;
  sales: number;
}
export interface OrderTypeRow {
  type: OrderType;
  count: number;
  amount: number;
}
