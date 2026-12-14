import { del, get, patch, post } from './client';
import type {
  AuthResponse,
  Category,
  CategoryReport,
  Customer,
  Dashboard,
  DiningTable,
  Discount,
  DiscountValidation,
  Expense,
  InventoryItem,
  MenuItem,
  Order,
  OrderItemStatus,
  OrderStatus,
  OrderType,
  OrderTypeReport,
  Paginated,
  PaymentMethod,
  PaymentMethodReport,
  Reservation,
  ReservationStatus,
  SalesReport,
  Settings,
  StaffReport,
  StockMovementType,
  TableStatus,
  TopItemReport,
  User,
} from '../types';

export interface OrderItemInput {
  menuItemId: string;
  quantity: number;
  notes?: string;
  addonIds?: string[];
}

export interface CreateOrderInput {
  type: OrderType;
  tableId?: string | null;
  customerId?: string | null;
  guests?: number;
  notes?: string;
  deliveryAddress?: string;
  discountCode?: string;
  items: OrderItemInput[];
  payment?: { amount: number; method: PaymentMethod; tendered?: number };
}

export type Range = { from?: string; to?: string };

export const api = {
  health: () => get<{ status: string; db: string; time: string }>('/health'),

  // auth
  login: (email: string, password: string) =>
    post<AuthResponse>('/auth/login', { email, password }),
  pinLogin: (pin: string) => post<AuthResponse>('/auth/pin-login', { pin }),
  me: () => get<User>('/auth/me'),
  updateProfile: (body: { name?: string; phone?: string; avatar?: string }) =>
    patch<User>('/auth/profile', body),
  changePassword: (currentPassword: string, newPassword: string) =>
    post<{ success: boolean }>('/auth/change-password', { currentPassword, newPassword }),

  // users
  users: (params?: { search?: string; role?: string }) => get<User[]>('/users', params),
  user: (id: string) => get<User>(`/users/${id}`),
  createUser: (body: Record<string, unknown>) => post<User>('/users', body),
  updateUser: (id: string, body: Record<string, unknown>) => patch<User>(`/users/${id}`, body),
  deleteUser: (id: string) => del<unknown>(`/users/${id}`),

  // categories
  categories: (includeInactive = false) =>
    get<Category[]>('/categories', includeInactive ? { includeInactive: true } : undefined),
  createCategory: (body: Record<string, unknown>) => post<Category>('/categories', body),
  updateCategory: (id: string, body: Record<string, unknown>) =>
    patch<Category>(`/categories/${id}`, body),
  deleteCategory: (id: string) => del<unknown>(`/categories/${id}`),

  // menu
  menuItems: (params?: {
    categoryId?: string;
    search?: string;
    available?: boolean;
    featured?: boolean;
  }) => get<MenuItem[]>('/menu-items', params),
  menuItem: (id: string) => get<MenuItem>(`/menu-items/${id}`),
  createMenuItem: (body: Record<string, unknown>) => post<MenuItem>('/menu-items', body),
  updateMenuItem: (id: string, body: Record<string, unknown>) =>
    patch<MenuItem>(`/menu-items/${id}`, body),
  setAvailability: (id: string, isAvailable: boolean) =>
    patch<MenuItem>(`/menu-items/${id}/availability`, { isAvailable }),
  deleteMenuItem: (id: string) => del<unknown>(`/menu-items/${id}`),

  // tables
  tables: (params?: { area?: string; status?: string }) => get<DiningTable[]>('/tables', params),
  areas: () => get<string[]>('/tables/areas'),
  setTableStatus: (id: string, status: TableStatus) =>
    patch<DiningTable>(`/tables/${id}/status`, { status }),
  createTable: (body: Record<string, unknown>) => post<DiningTable>('/tables', body),
  updateTable: (id: string, body: Record<string, unknown>) =>
    patch<DiningTable>(`/tables/${id}`, body),
  deleteTable: (id: string) => del<unknown>(`/tables/${id}`),

  // customers
  customers: (params?: { search?: string; page?: number; limit?: number }) =>
    get<Paginated<Customer>>('/customers', params),
  customer: (id: string) => get<Customer>(`/customers/${id}`),
  createCustomer: (body: Record<string, unknown>) => post<Customer>('/customers', body),
  updateCustomer: (id: string, body: Record<string, unknown>) =>
    patch<Customer>(`/customers/${id}`, body),
  deleteCustomer: (id: string) => del<unknown>(`/customers/${id}`),

  // orders
  orders: (params?: {
    status?: string;
    type?: string;
    paymentStatus?: string;
    tableId?: string;
    from?: string;
    to?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => get<Paginated<Order>>('/orders', params),
  activeOrders: () => get<Order[]>('/orders/active'),
  kitchenOrders: () => get<Order[]>('/orders/kitchen'),
  order: (id: string) => get<Order>(`/orders/${id}`),
  createOrder: (body: CreateOrderInput) => post<Order>('/orders', body),
  updateOrder: (id: string, body: Record<string, unknown>) => patch<Order>(`/orders/${id}`, body),
  addOrderItems: (id: string, items: OrderItemInput[]) =>
    post<Order>(`/orders/${id}/items`, { items }),
  updateOrderItem: (
    id: string,
    itemId: string,
    body: { quantity?: number; notes?: string; status?: OrderItemStatus },
  ) => patch<Order>(`/orders/${id}/items/${itemId}`, body),
  deleteOrderItem: (id: string, itemId: string) => del<Order>(`/orders/${id}/items/${itemId}`),
  setOrderStatus: (id: string, status: OrderStatus) =>
    patch<Order>(`/orders/${id}/status`, { status }),
  addPayment: (
    id: string,
    body: { amount: number; method: PaymentMethod; tendered?: number; reference?: string },
  ) => post<Order>(`/orders/${id}/payments`, body),
  cancelOrder: (id: string, reason?: string) => post<Order>(`/orders/${id}/cancel`, { reason }),
  refundOrder: (id: string) => post<Order>(`/orders/${id}/refund`, {}),

  // reservations
  reservations: (params?: { date?: string; status?: string }) =>
    get<Reservation[]>('/reservations', params),
  createReservation: (body: Record<string, unknown>) => post<Reservation>('/reservations', body),
  updateReservation: (id: string, body: Record<string, unknown>) =>
    patch<Reservation>(`/reservations/${id}`, body),
  setReservationStatus: (id: string, status: ReservationStatus) =>
    patch<Reservation>(`/reservations/${id}/status`, { status }),
  deleteReservation: (id: string) => del<unknown>(`/reservations/${id}`),

  // inventory
  inventory: (params?: { search?: string; lowStock?: boolean }) =>
    get<InventoryItem[]>('/inventory', params),
  inventoryItem: (id: string) => get<InventoryItem>(`/inventory/${id}`),
  createInventory: (body: Record<string, unknown>) => post<InventoryItem>('/inventory', body),
  updateInventory: (id: string, body: Record<string, unknown>) =>
    patch<InventoryItem>(`/inventory/${id}`, body),
  deleteInventory: (id: string) => del<unknown>(`/inventory/${id}`),
  addMovement: (id: string, body: { type: StockMovementType; quantity: number; note?: string }) =>
    post<InventoryItem>(`/inventory/${id}/movements`, body),

  // discounts
  discounts: () => get<Discount[]>('/discounts'),
  validateDiscount: (code: string, subtotal: number) =>
    get<DiscountValidation>(`/discounts/validate/${encodeURIComponent(code)}`, { subtotal }),
  createDiscount: (body: Record<string, unknown>) => post<Discount>('/discounts', body),
  updateDiscount: (id: string, body: Record<string, unknown>) =>
    patch<Discount>(`/discounts/${id}`, body),
  deleteDiscount: (id: string) => del<unknown>(`/discounts/${id}`),

  // expenses
  expenses: (params?: Range & { category?: string; page?: number; limit?: number }) =>
    get<Paginated<Expense>>('/expenses', params),
  expenseCategories: () => get<string[]>('/expenses/categories'),
  createExpense: (body: Record<string, unknown>) => post<Expense>('/expenses', body),
  updateExpense: (id: string, body: Record<string, unknown>) =>
    patch<Expense>(`/expenses/${id}`, body),
  deleteExpense: (id: string) => del<unknown>(`/expenses/${id}`),

  // reports
  dashboard: () => get<Dashboard>('/reports/dashboard'),
  sales: (params: Range & { groupBy?: 'day' | 'week' | 'month' }) =>
    get<SalesReport>('/reports/sales', params),
  topItems: (params: Range & { limit?: number }) =>
    get<TopItemReport[]>('/reports/top-items', params),
  categoryReport: (params: Range) => get<CategoryReport[]>('/reports/categories', params),
  paymentMethods: (params: Range) => get<PaymentMethodReport[]>('/reports/payment-methods', params),
  staffReport: (params: Range) => get<StaffReport[]>('/reports/staff', params),
  orderTypes: (params: Range) => get<OrderTypeReport[]>('/reports/order-types', params),

  // settings
  settings: () => get<Settings>('/settings'),
  updateSettings: (body: Partial<Settings>) => patch<Settings>('/settings', body),
};
