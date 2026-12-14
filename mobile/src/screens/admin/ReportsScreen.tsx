import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api';
import { AreaChart, CHART_COLORS, DonutChart, HBar, Legend } from '../../components/Charts';
import { Screen } from '../../components/Screen';
import {
  Avatar,
  Badge,
  Card,
  Chip,
  Row,
  SectionTitle,
  SkeletonList,
  Stat,
  T,
} from '../../components/ui';
import { colors, spacing } from '../../theme';
import { compactMoney, money, titleCase } from '../../utils/format';

type Preset = '7d' | '30d' | '90d' | 'today';

function getRange(preset: Preset): { from: string; to: string; groupBy: 'day' | 'week' } {
  const now = new Date();
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  if (preset === '7d') {
    from.setDate(from.getDate() - 6);
  } else if (preset === '30d') {
    from.setDate(from.getDate() - 29);
  } else if (preset === '90d') {
    from.setDate(from.getDate() - 89);
  }
  return {
    from: from.toISOString(),
    to: now.toISOString(),
    groupBy: preset === '90d' ? 'week' : 'day',
  };
}

export default function ReportsScreen() {
  const [preset, setPreset] = useState<Preset>('30d');
  const range = useMemo(() => getRange(preset), [preset]);

  const salesQ = useQuery({
    queryKey: ['reports', 'sales', preset],
    queryFn: () => api.sales({ from: range.from, to: range.to, groupBy: range.groupBy }),
  });
  const topQ = useQuery({
    queryKey: ['reports', 'top-items', preset],
    queryFn: () => api.topItems({ from: range.from, to: range.to, limit: 8 }),
  });
  const payQ = useQuery({
    queryKey: ['reports', 'payment-methods', preset],
    queryFn: () => api.paymentMethods({ from: range.from, to: range.to }),
  });
  const staffQ = useQuery({
    queryKey: ['reports', 'staff', preset],
    queryFn: () => api.staffReport({ from: range.from, to: range.to }),
  });

  const loading = salesQ.isLoading;
  const refreshing =
    salesQ.isRefetching || topQ.isRefetching || payQ.isRefetching || staffQ.isRefetching;

  const refetchAll = () => {
    salesQ.refetch();
    topQ.refetch();
    payQ.refetch();
    staffQ.refetch();
  };

  const summary = salesQ.data?.summary;
  const series = (salesQ.data?.series ?? []).map(p => ({
    label: p.date.slice(5),
    value: Number(p.sales ?? 0),
  }));
  const topItems = topQ.data ?? [];
  const maxTop = Math.max(1, ...topItems.map(t => Number(t.revenue ?? 0)));
  const payments = payQ.data ?? [];
  const totalPay = payments.reduce((s, p) => s + Number(p.amount ?? 0), 0);
  const staff = staffQ.data ?? [];

  return (
    <Screen title="Reports" subtitle="Sales, profit & performance" back>
      <View style={styles.top}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {(
            [
              { key: 'today', label: 'Today' },
              { key: '7d', label: 'Last 7 Days' },
              { key: '30d', label: 'Last 30 Days' },
              { key: '90d', label: 'Last 90 Days' },
            ] as { key: Preset; label: string }[]
          ).map(p => (
            <Chip
              key={p.key}
              label={p.label}
              selected={preset === p.key}
              onPress={() => setPreset(p.key)}
            />
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <SkeletonList count={5} height={110} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refetchAll}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }>
          <View style={styles.kpiGrid}>
            <Card style={styles.kpiCard}>
              <T variant="caption">Gross Sales</T>
              <T variant="h2" color={colors.primary600} style={styles.tabular}>
                {money(summary?.grossSales ?? 0)}
              </T>
            </Card>
            <Card style={styles.kpiCard}>
              <T variant="caption">Net Profit</T>
              <T
                variant="h2"
                color={(summary?.profit ?? 0) >= 0 ? colors.success : colors.danger}
                style={styles.tabular}>
                {money(summary?.profit ?? 0)}
              </T>
            </Card>
            <Card style={styles.kpiCard}>
              <T variant="caption">Orders</T>
              <T variant="h2" style={styles.tabular}>
                {summary?.orders ?? 0}
              </T>
            </Card>
            <Card style={styles.kpiCard}>
              <T variant="caption">Avg Order</T>
              <T variant="h2" style={styles.tabular}>
                {money(summary?.avgOrderValue ?? 0)}
              </T>
            </Card>
          </View>

          <Card>
            <SectionTitle title="Financial Breakdown" />
            <Stat label="Net Sales" value={money(summary?.netSales ?? 0)} />
            <Stat label="Tax Collected" value={money(summary?.tax ?? 0)} />
            <Stat label="Service Charge" value={money(summary?.serviceCharge ?? 0)} />
            <Stat label="Discounts Given" value={`-${money(summary?.discounts ?? 0)}`} color={colors.warning} />
            <Stat label="Operating Expenses" value={`-${money(summary?.expenses ?? 0)}`} color={colors.danger} />
          </Card>

          <Card>
            <SectionTitle title="Sales Trend" />
            {series.length > 0 ? (
              <AreaChart
                data={series}
                height={190}
                color={colors.primary}
                formatValue={compactMoney}
              />
            ) : (
              <T variant="muted">No sales in this date range.</T>
            )}
          </Card>

          <Card>
            <SectionTitle title="Payment Methods" />
            {payments.length === 0 ? (
              <T variant="muted">No payment data.</T>
            ) : (
              <Row gap={spacing.lg} style={styles.donutRow}>
                <DonutChart
                  size={130}
                  stroke={18}
                  centerValue={compactMoney(totalPay)}
                  centerLabel="Total"
                  data={payments.map((p, idx) => ({
                    label: titleCase(p.method),
                    value: Number(p.amount ?? 0),
                    color: CHART_COLORS[idx % CHART_COLORS.length],
                  }))}
                />
                <Legend
                  items={payments.map((p, idx) => ({
                    label: `${titleCase(p.method)} (${p.count})`,
                    value: money(p.amount),
                    color: CHART_COLORS[idx % CHART_COLORS.length]!,
                  }))}
                />
              </Row>
            )}
          </Card>

          <Card>
            <SectionTitle title="Top Selling Items" />
            {topItems.length === 0 ? (
              <T variant="muted">No item sales in this period.</T>
            ) : (
              <View style={styles.listGap}>
                {topItems.map(item => (
                  <View key={item.menuItemId} style={styles.barRow}>
                    <Row between>
                      <View style={styles.flex}>
                        <T variant="body" style={styles.bold} numberOfLines={1}>
                          {item.name}
                        </T>
                        <T variant="caption">{item.category}</T>
                      </View>
                      <T variant="body" style={[styles.bold, styles.tabular]}>
                        {money(item.revenue)} ({item.quantity})
                      </T>
                    </Row>
                    <HBar value={Number(item.revenue)} max={maxTop} />
                  </View>
                ))}
              </View>
            )}
          </Card>

          <Card>
            <SectionTitle title="Staff Performance" />
            {staff.length === 0 ? (
              <T variant="muted">No staff sales recorded.</T>
            ) : (
              <View style={styles.listGap}>
                {staff.map(st => (
                  <Row key={st.userId} gap={spacing.md}>
                    <Avatar name={st.name} size={38} />
                    <View style={styles.flex}>
                      <Row gap={6}>
                        <T variant="title" numberOfLines={1}>
                          {st.name}
                        </T>
                        <Badge label={st.role} color={colors.slate} />
                      </Row>
                      <T variant="caption">{st.orders} orders</T>
                    </View>
                    <T variant="title" style={styles.tabular}>
                      {money(st.sales)}
                    </T>
                  </Row>
                ))}
              </View>
            )}
          </Card>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  tabular: { fontVariant: ['tabular-nums'] },
  top: { paddingBottom: spacing.sm },
  chips: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 100 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kpiCard: { width: '47.5%', flexGrow: 1, padding: spacing.md, gap: 4 },
  donutRow: { alignItems: 'center' },
  listGap: { gap: spacing.md },
  barRow: { gap: 6 },
});
