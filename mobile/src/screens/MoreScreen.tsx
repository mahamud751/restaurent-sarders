import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  BarChart3,
  CalendarClock,
  ChevronRight,
  LogOut,
  Package,
  Percent,
  Receipt,
  Settings,
  User as UserIcon,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Screen } from '../components/Screen';
import { Avatar, Badge, Button, Card, Row, T } from '../components/ui';
import { confirm } from '../hooks';
import type { RootStackParamList } from '../navigation/types';
import { can, useAuth } from '../store/auth';
import { alpha, colors, radius, spacing } from '../theme';
import { titleCase } from '../utils/format';

interface MenuItemRow {
  label: string;
  subtitle: string;
  icon: LucideIcon;
  color: string;
  route: keyof RootStackParamList;
}

export default function MoreScreen() {
  const nav = useNavigation();
  const { user, logout } = useAuth();
  const role = user?.role;
  const hasAdmin = can(role, 'admin');
  const hasSettings = can(role, 'settings');

  const operationsItems: MenuItemRow[] = [
    {
      label: 'Customers',
      subtitle: 'Directory, loyalty & order history',
      icon: Users,
      color: colors.info,
      route: 'Customers',
    },
    {
      label: 'Reservations',
      subtitle: 'Bookings, seating & table assignment',
      icon: CalendarClock,
      color: colors.violet,
      route: 'Reservations',
    },
  ];

  const managementItems: MenuItemRow[] = [
    {
      label: 'Menu & Categories',
      subtitle: 'Items, pricing, addons & availability',
      icon: Utensils,
      color: colors.primary,
      route: 'MenuAdmin',
    },
    {
      label: 'Staff & Roles',
      subtitle: 'Accounts, PINs & permissions',
      icon: UserIcon,
      color: colors.info,
      route: 'Staff',
    },
    {
      label: 'Inventory',
      subtitle: 'Stock levels, alerts & movements',
      icon: Package,
      color: colors.warning,
      route: 'Inventory',
    },
    {
      label: 'Discounts',
      subtitle: 'Promo codes & minimum orders',
      icon: Percent,
      color: colors.success,
      route: 'Discounts',
    },
    {
      label: 'Expenses',
      subtitle: 'Operating costs & categories',
      icon: Wallet,
      color: colors.danger,
      route: 'Expenses',
    },
    {
      label: 'Reports & Analytics',
      subtitle: 'Sales, profit, top items & staff',
      icon: BarChart3,
      color: colors.primary600,
      route: 'Reports',
    },
  ];

  const renderSection = (title: string, items: MenuItemRow[]) => (
    <View style={styles.section}>
      <T variant="label" style={styles.sectionLabel}>
        {title}
      </T>
      <Card padded={false}>
        {items.map((item, idx) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.route}
              onPress={() => nav.navigate(item.route as never)}
              style={[
                styles.rowCard,
                idx < items.length - 1 && styles.rowBorder,
              ]}>
              <Row gap={spacing.md}>
                <View style={[styles.iconBox, { backgroundColor: alpha(item.color, 0.12) }]}>
                  <Icon size={20} color={item.color} />
                </View>
                <View style={styles.flex}>
                  <T variant="title">{item.label}</T>
                  <T variant="caption">{item.subtitle}</T>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </Row>
            </Card>
          );
        })}
      </Card>
    </View>
  );

  return (
    <Screen title="More" subtitle="Management & account">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {user && (
          <Card onPress={() => nav.navigate('Profile')}>
            <Row gap={spacing.md}>
              <Avatar name={user.name} size={52} />
              <View style={styles.flex}>
                <T variant="h3">{user.name}</T>
                <T variant="muted">{user.email}</T>
                <View style={styles.badgeWrap}>
                  <Badge label={titleCase(user.role)} color={colors.primary} />
                </View>
              </View>
              <ChevronRight size={18} color={colors.textMuted} />
            </Row>
          </Card>
        )}

        {role !== 'KITCHEN' && renderSection('Operations', operationsItems)}
        {hasAdmin && renderSection('Management', managementItems)}

        {renderSection('Account & System', [
          ...(hasSettings
            ? [
                {
                  label: 'Restaurant Settings',
                  subtitle: 'Tax, service charge, currency & receipt',
                  icon: Settings,
                  color: colors.slate,
                  route: 'Settings' as const,
                },
              ]
            : []),
          {
            label: 'My Profile',
            subtitle: 'Edit profile, password & server URL',
            icon: Receipt,
            color: colors.primary,
            route: 'Profile' as const,
          },
        ])}

        <Button
          title="Sign Out"
          variant="outline"
          icon={LogOut}
          onPress={() =>
            confirm(
              'Sign out',
              'You will need to log in again with your PIN or password.',
              () => {
                logout();
              },
              'Sign Out',
            )
          }
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 100 },
  badgeWrap: { marginTop: 6 },
  section: { gap: spacing.sm },
  sectionLabel: { paddingHorizontal: 4 },
  rowCard: {
    borderWidth: 0,
    borderRadius: 0,
    shadowOpacity: 0,
    elevation: 0,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
