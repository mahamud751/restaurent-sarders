import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  Armchair,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  MoreHorizontal,
  ShoppingBag,
  User as UserIcon,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { can, useAuth } from '../store/auth';
import { colors } from '../theme';
import type { RootStackParamList, TabParamList } from './types';

import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import DashboardScreen from '../screens/DashboardScreen';
import POSScreen from '../screens/pos/POSScreen';
import TablesScreen from '../screens/TablesScreen';
import OrdersScreen from '../screens/OrdersScreen';
import KitchenScreen from '../screens/KitchenScreen';
import MoreScreen from '../screens/MoreScreen';
import OrderDetailScreen from '../screens/OrderDetailScreen';
import PaymentScreen from '../screens/PaymentScreen';
import ReceiptScreen from '../screens/ReceiptScreen';

import MenuAdminScreen from '../screens/admin/MenuAdminScreen';
import StaffScreen from '../screens/admin/StaffScreen';
import CustomersScreen from '../screens/admin/CustomersScreen';
import ReservationsScreen from '../screens/admin/ReservationsScreen';
import InventoryScreen from '../screens/admin/InventoryScreen';
import DiscountsScreen from '../screens/admin/DiscountsScreen';
import ExpensesScreen from '../screens/admin/ExpensesScreen';
import ReportsScreen from '../screens/admin/ReportsScreen';
import SettingsScreen from '../screens/admin/SettingsScreen';
import ProfileScreen from '../screens/admin/ProfileScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function ProfileTabScreen() {
  return <ProfileScreen hideBack />;
}

function makeTabIcon(Icon: LucideIcon) {
  return ({ color, size }: { color: string; size: number }) => <Icon color={color} size={size} />;
}

function MainTabs() {
  const role = useAuth(s => s.user?.role);
  const showPos = can(role, 'pos');
  const showTables = can(role, 'tables');
  const showOrders = can(role, 'orders');
  const showKitchen = can(role, 'kitchen');
  const showDashboard = can(role, 'dashboard');
  const showAdminMore = role === 'ADMIN' || role === 'MANAGER' || role === 'CASHIER';

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
      }}>
      {showPos && (
        <Tab.Screen
          name="POS"
          component={POSScreen}
          options={{
            tabBarLabel: 'POS',
            tabBarIcon: makeTabIcon(ShoppingBag),
          }}
        />
      )}
      {showTables && (
        <Tab.Screen
          name="Tables"
          component={TablesScreen}
          options={{
            tabBarLabel: 'Tables',
            tabBarIcon: makeTabIcon(Armchair),
          }}
        />
      )}
      {showOrders && (
        <Tab.Screen
          name="Orders"
          component={OrdersScreen}
          options={{
            tabBarLabel: 'Orders',
            tabBarIcon: makeTabIcon(ClipboardList),
          }}
        />
      )}
      {showKitchen && (
        <Tab.Screen
          name="Kitchen"
          component={KitchenScreen}
          options={{
            tabBarLabel: 'Kitchen',
            tabBarIcon: makeTabIcon(ChefHat),
          }}
        />
      )}
      {showDashboard && (
        <Tab.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{
            tabBarLabel: 'Dashboard',
            tabBarIcon: makeTabIcon(LayoutDashboard),
          }}
        />
      )}
      <Tab.Screen
        name="More"
        component={showAdminMore ? MoreScreen : ProfileTabScreen}
        options={{
          tabBarLabel: showAdminMore ? 'More' : 'Profile',
          tabBarIcon: makeTabIcon(showAdminMore ? MoreHorizontal : UserIcon),
        }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const hydrated = useAuth(s => s.hydrated);
  const token = useAuth(s => s.token);
  const user = useAuth(s => s.user);

  if (!hydrated) {
    return <SplashScreen />;
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      {!token || !user ? (
        <Stack.Screen name="Login" component={LoginScreen} />
      ) : (
        <>
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen name="OrderDetail" component={OrderDetailScreen} />
          <Stack.Screen name="Payment" component={PaymentScreen} />
          <Stack.Screen name="Receipt" component={ReceiptScreen} />
          <Stack.Screen name="MenuAdmin" component={MenuAdminScreen} />
          <Stack.Screen name="Staff" component={StaffScreen} />
          <Stack.Screen name="Customers" component={CustomersScreen} />
          <Stack.Screen name="Reservations" component={ReservationsScreen} />
          <Stack.Screen name="Inventory" component={InventoryScreen} />
          <Stack.Screen name="Discounts" component={DiscountsScreen} />
          <Stack.Screen name="Expenses" component={ExpensesScreen} />
          <Stack.Screen name="Reports" component={ReportsScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: Platform.OS === 'ios' ? 84 : 64,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
});
