import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Login: undefined;
  Main: NavigatorScreenParams<TabParamList> | undefined;
  OrderDetail: { id: string };
  Payment: { orderId: string };
  Receipt: { orderId: string };
  KitchenStack: undefined;
  MenuAdmin: undefined;
  MenuItemForm: { id?: string };
  Staff: undefined;
  Customers: undefined;
  CustomerDetail: { id: string };
  Reservations: undefined;
  Inventory: undefined;
  InventoryDetail: { id: string };
  Discounts: undefined;
  Expenses: undefined;
  Reports: undefined;
  Settings: undefined;
  Profile: undefined;
  ServerSettings: undefined;
};

export type TabParamList = {
  Dashboard: undefined;
  POS: undefined;
  Tables: undefined;
  Orders: undefined;
  Kitchen: undefined;
  More: undefined;
};

export type RootProps<K extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  K
>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
