import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import {
  AlertTriangle,
  Armchair,
  CalendarClock,
  DollarSign,
  Receipt,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { api } from '../api';
import { BarChart, HBar } from '../components/Charts';
import { OrderCard } from '../components/OrderParts';
import { Screen, useIsTablet } from '../components/Screen';
import {
  AnimatedNumber,
  Card,
  FadeIn,
  Row,
  SectionTitle,
  SkeletonList,
  T,
} from '../components/ui';
import { useAuth } from '../store/auth';
import { alpha, colors, spacing } from '../theme';
import { compactMoney, money } from '../utils/format';

function KpiCard({
  label,
  value,
  format,
  icon: Icon,
  color,
  change,
  subtitle,
  index,
}: {
  label: string;
  value: number;
  format: (n: number) => string;
  icon: LucideIcon;
  color: string;
  change?: number;
  subtitle?: string;
  index: number;
}) {
  const up = (change ?? 0) >= 0;
  return (
    <FadeIn index={index} style={styles.kpiCell}>
      <Card style={styles.kpiCard}>
        <Row between>
          <View style={[styles.kpiIcon, { backgroundColor: alpha(color, 0.14) }]}>
            <Icon size={18} color={color} />
          </View>
          {change !== undefined ? (
            <Row gap={3}>
              {up ? (
                <TrendingUp size={13} color={colors.success} />
              ) : (
                <TrendingDown size={13} color={colors.danger} />
              )}
              <T variant="caption" color={up ? colors.success : colors.danger} style={styles.bold}>
                {up ? '+' : ''}
                {change.toFixed(1)}%
              </T>
            </Row>
          ) : null}
        </Row>
        <AnimatedNumber value={value} format={format} style={styles.kpiValue} />
        <T variant="caption" numberOfLines={1}>
          {subtitle ?? label}
        </T>
      </Card>
    </FadeIn>
  );
}

export default function DashboardScreen() {
  const nav = useNavigation();
  const isTablet = useIsTablet();
  const user = useAuth(s => s.user);

  const dashQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: api.dashboard,
  });

  const data = dashQuery.data;
  const hourly = (data?.hourlySales ?? []).map(h => ({
    label: `${h.hour}h`,
    value: Number(h.sales ?? 0),
  }));
  const maxTopRevenue = Math.max(1, ...(data?.topItems ?? []).map(t => Number(t.revenue ?? 0)));

  return (
    <Screen
      title="Dashboard"
      subtitle={user ? `Welcome back, ${user.name}` : 'Today at a glance'}>
      {dashQuery.isLoading ? (
        <SkeletonList count={5} height={110} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={dashQuery.isRefetching}
              onRefresh={() => {
                dashQuery.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }>
          <View style={[styles.kpiGrid, isTablet && styles.kpiGridTablet]}>
            <KpiCard
              index={0}
              label="Today's Sales"
              value={Number(data?.todaySales ?? 0)}
              format={n => money(n)}
              icon={DollarSign}
              color={colors.primary}
              change={data?.salesChange}
            />
            <KpiCard
              index={1}
              label="Orders Today"
              value={Number(data?.todayOrders ?? 0)}
              format={n => String(Math.round(n))}
              icon={Receipt}
              color={colors.info}
              change={data?.ordersChange}
            />
            <KpiCard
              index={2}
              label="Avg Order"
              value={Number(data?.avgOrderValue ?? 0)}
              format={n => money(n)}
              icon={ShoppingBag}
              color={colors.success}
              subtitle={`Active: ${data?.activeOrders ?? 0}`}
            />
            <KpiCard
              index={3}
              label="Tables Occupied"
              value={Number(data?.occupiedTables ?? 0)}
              format={n => `${Math.round(n)}/${data?.totalTables ?? 0}`}
              icon={Armchair}
              color={colors.violet}
              subtitle="Occupied / Total"
            />
          </View>

          {(Number(data?.lowStockCount ?? 0) > 0 || Number(data?.pendingReservations ?? 0) > 0) && (
            <Row gap={spacing.sm}>
              {Number(data?.lowStockCount ?? 0) > 0 && (
                <Card
                  style={[styles.alertCard, styles.flex]}
                  onPress={() => nav.navigate('Inventory')}>
                  <Row gap={spacing.sm}>
                    <AlertTriangle size={18} color={colors.danger} />
                    <View style={styles.flex}>
                      <T variant="title">{data?.lowStockCount} Low Stock</T>
                      <T variant="caption">Tap to review</T>
                    </View>
                  </Row>
                </Card>
              )}
              {Number(data?.pendingReservations ?? 0) > 0 && (
                <Card
                  style={[styles.alertCard, styles.flex]}
                  onPress={() => nav.navigate('Reservations')}>
                  <Row gap={spacing.sm}>
                    <CalendarClock size={18} color={colors.info} />
                    <View style={styles.flex}>
                      <T variant="title">{data?.pendingReservations} Pending</T>
                      <T variant="caption">Reservations</T>
                    </View>
                  </Row>
                </Card>
              )}
            </Row>
          )}

          <Card>
            <SectionTitle title="Hourly Sales" />
            {hourly.length > 0 ? (
              <BarChart
                data={hourly}
                height={170}
                color={colors.primary}
                formatValue={compactMoney}
              />
            ) : (
              <T variant="muted">No sales recorded yet today.</T>
            )}
          </Card>

          <Card>
            <SectionTitle
              title="Top Selling Items"
              action={{ label: 'Reports', onPress: () => nav.navigate('Reports') }}
            />
            {(data?.topItems ?? []).length === 0 ? (
              <T variant="muted">No items sold yet today.</T>
            ) : (
              <View style={styles.topList}>
                {(data?.topItems ?? []).map(item => (
                  <View key={item.menuItemId} style={styles.topRow}>
                    <Row between>
                      <T variant="body" style={styles.bold} numberOfLines={1}>
                        {item.name}
                      </T>
                      <T variant="body" style={styles.bold}>
                        {money(item.revenue)} · {item.quantity} sold
                      </T>
                    </Row>
                    <HBar value={Number(item.revenue)} max={maxTopRevenue} />
                  </View>
                ))}
              </View>
            )}
          </Card>

          <View style={styles.recentWrap}>
            <SectionTitle
              title="Recent Orders"
              action={{
                label: 'See all',
                onPress: () => nav.navigate('Main', { screen: 'Orders' }),
              }}
            />
            {(data?.recentOrders ?? []).length === 0 ? (
              <Card>
                <T variant="muted">No recent orders.</T>
              </Card>
            ) : (
              <View style={styles.ordersList}>
                {(data?.recentOrders ?? []).map(o => (
                  <OrderCard
                    key={o.id}
                    order={o}
                    onPress={() => nav.navigate('OrderDetail', { id: o.id })}
                  />
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 100 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  kpiGridTablet: { flexWrap: 'nowrap' },
  kpiCell: { width: '47.5%', flexGrow: 1 },
  kpiCard: { gap: spacing.xs, padding: spacing.md },
  kpiIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 22,
    color: colors.text,
    marginTop: spacing.xs,
    letterSpacing: -0.4,
  },
  alertCard: { padding: spacing.md },
  topList: { gap: spacing.md },
  topRow: { gap: 6 },
  recentWrap: { gap: spacing.sm },
  ordersList: { gap: spacing.sm },
});
