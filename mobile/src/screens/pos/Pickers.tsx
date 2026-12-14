import React, { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Phone, Search, UserPlus, Users } from 'lucide-react-native';
import { api } from '../../api';
import { Sheet } from '../../components/Sheet';
import { Avatar, Button, Chip, EmptyState, Input, PressableScale, Row, T } from '../../components/ui';
import { toast } from '../../hooks';
import { alpha, colors, radius, spacing, tableStatusColor } from '../../theme';
import type { Customer, DiningTable } from '../../types';
import { titleCase } from '../../utils/format';

export function TablePickerSheet({
  visible,
  onClose,
  onPick,
  selectedId,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (t: DiningTable | null) => void;
  selectedId: string | null;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['tables'],
    queryFn: () => api.tables(),
    enabled: visible,
  });
  const [area, setArea] = useState<string>('All');
  const areas = ['All', ...Array.from(new Set((data ?? []).map(t => t.area)))];
  const tables = (data ?? []).filter(t => t.isActive && (area === 'All' || t.area === area));

  return (
    <Sheet visible={visible} onClose={onClose} title="Select table" subtitle="Available tables are highlighted">
      <Row wrap style={styles.areas}>
        {areas.map(a => (
          <Chip key={a} label={a} selected={a === area} onPress={() => setArea(a)} />
        ))}
      </Row>
      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : (
        <View style={styles.grid}>
          {tables.map(t => {
            const c = tableStatusColor[t.status] ?? colors.slate;
            const selected = t.id === selectedId;
            return (
              <PressableScale
                key={t.id}
                onPress={() => onPick(t)}
                style={[
                  styles.table,
                  { borderColor: selected ? colors.primary : alpha(c, 0.4), backgroundColor: alpha(c, 0.08) },
                  selected && styles.tableSelected,
                ]}>
                <T variant="h3">{t.name}</T>
                <Row gap={4}>
                  <Users size={12} color={colors.textMuted} />
                  <T variant="caption">{t.capacity}</T>
                </Row>
                <T variant="caption" color={c} style={styles.bold}>{titleCase(t.status)}</T>
              </PressableScale>
            );
          })}
        </View>
      )}
      {selectedId ? (
        <Button title="Clear table" variant="ghost" onPress={() => onPick(null)} style={styles.clear} />
      ) : null}
    </Sheet>
  );
}

export function CustomerPickerSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (c: Customer | null) => void;
}) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const { data, isFetching } = useQuery({
    queryKey: ['customers', 'picker', search],
    queryFn: () => api.customers({ search, limit: 30 }),
    enabled: visible,
  });

  const quickAdd = async () => {
    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }
    setSaving(true);
    try {
      const c = await api.createCustomer({ name: name.trim(), phone: phone.trim() || undefined });
      qc.invalidateQueries({ queryKey: ['customers'] });
      toast.success('Customer added', c.name);
      onPick(c);
      setAdding(false);
      setName('');
      setPhone('');
    } catch (e) {
      toast.apiError(e, 'Could not add customer');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Customer" scroll={false}>
      {adding ? (
        <View>
          <Input label="Name *" value={name} onChangeText={setName} placeholder="Customer name" />
          <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" icon={Phone} placeholder="+1 555 0100" />
          <Row>
            <Button title="Back" variant="outline" onPress={() => setAdding(false)} style={styles.flex} />
            <Button title="Add & select" onPress={quickAdd} loading={saving} style={styles.flex} />
          </Row>
        </View>
      ) : (
        <View style={styles.flexShrink}>
          <Row>
            <Input
              icon={Search}
              value={search}
              onChangeText={setSearch}
              placeholder="Search name or phone"
              containerStyle={styles.flex}
              autoCorrect={false}
            />
            <Button title="New" icon={UserPlus} variant="secondary" onPress={() => { setName(search); setAdding(true); }} style={styles.newBtn} />
          </Row>
          <FlatList
            data={data?.data ?? []}
            keyExtractor={c => c.id}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            ListEmptyComponent={
              isFetching ? (
                <ActivityIndicator color={colors.primary} style={styles.loader} />
              ) : (
                <EmptyState icon={Users} title="No customers" subtitle="Add a new customer instead" />
              )
            }
            renderItem={({ item }) => (
              <PressableScale onPress={() => onPick(item)} style={styles.customerRow} scaleTo={0.98}>
                <Avatar name={item.name} size={38} />
                <View style={styles.flex}>
                  <T variant="title">{item.name}</T>
                  <T variant="caption">{item.phone ?? item.email ?? 'No contact'} · {item.loyaltyPoints} pts</T>
                </View>
              </PressableScale>
            )}
          />
          <Button title="Walk-in (no customer)" variant="ghost" onPress={() => onPick(null)} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  bold: { fontWeight: '700' },
  areas: { marginBottom: spacing.lg },
  loader: { marginVertical: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  table: {
    width: 96,
    height: 92,
    borderRadius: radius.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tableSelected: { borderWidth: 3 },
  clear: { marginTop: spacing.lg },
  newBtn: { marginBottom: spacing.md },
  list: { maxHeight: 420, minHeight: 200 },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
