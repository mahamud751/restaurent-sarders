import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Armchair, CalendarClock, Phone, Plus, Users } from 'lucide-react-native';
import { api } from '../../api';
import { Field, FormSheet } from '../../components/Form';
import { Screen } from '../../components/Screen';
import { Sheet } from '../../components/Sheet';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  FadeIn,
  IconButton,
  Row,
  SkeletonList,
  T,
} from '../../components/ui';
import { confirm, toast } from '../../hooks';
import { isMgmt, useAuth } from '../../store/auth';
import { colors, reservationStatusColor, spacing } from '../../theme';
import type { Reservation, ReservationStatus } from '../../types';
import { formatDateTime, titleCase, ymd, ymdhm } from '../../utils/format';

const STATUSES: ReservationStatus[] = [
  'PENDING',
  'CONFIRMED',
  'SEATED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
];

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return ymd(d);
}

export default function ReservationsScreen() {
  const qc = useQueryClient();
  const role = useAuth(s => s.user?.role);
  const mgmt = isMgmt(role);

  const [dateFilter, setDateFilter] = useState<'ALL' | 'TODAY' | 'TOMORROW'>('TODAY');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selected, setSelected] = useState<Reservation | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Reservation | null>(null);

  const dateParam =
    dateFilter === 'TODAY' ? addDays(0) : dateFilter === 'TOMORROW' ? addDays(1) : undefined;

  const resQuery = useQuery({
    queryKey: ['reservations', dateParam, statusFilter],
    queryFn: () =>
      api.reservations({
        date: dateParam,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      }),
  });

  const tablesQuery = useQuery({
    queryKey: ['tables'],
    queryFn: () => api.tables(),
  });

  const reservations = useMemo(() => resQuery.data ?? [], [resQuery.data]);
  const tables = useMemo(() => tablesQuery.data ?? [], [tablesQuery.data]);

  const fields = useMemo<Field[]>(
    () => [
      { key: 'customerName', label: 'Guest Name', placeholder: 'Sam Patel', required: true },
      { key: 'phone', label: 'Phone', type: 'phone', placeholder: '+1 555-0199', required: true, half: true },
      { key: 'partySize', label: 'Party Size', type: 'number', placeholder: '4', required: true, half: true },
      { key: 'dateTime', label: 'Date & Time', type: 'datetime', required: true },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'guest@example.com' },
      {
        key: 'tableId',
        label: 'Assign Table',
        type: 'select',
        allowEmpty: true,
        options: tables.map(t => ({ value: t.id, label: `${t.name} (${t.capacity}p)` })),
      },
      { key: 'notes', label: 'Notes', type: 'multiline', placeholder: 'Birthday, window seat...' },
    ],
    [tables],
  );

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['reservations'] });
    qc.invalidateQueries({ queryKey: ['tables'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const saveMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      editing ? api.updateReservation(editing.id, body) : api.createReservation(body),
    onSuccess: () => {
      invalidate();
      toast.success(editing ? 'Reservation updated' : 'Reservation created');
      setEditing(null);
    },
    onError: e => toast.apiError(e, 'Could not save reservation'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReservationStatus }) =>
      api.setReservationStatus(id, status),
    onSuccess: updated => {
      invalidate();
      setSelected(updated);
      toast.success('Status updated', titleCase(updated.status));
    },
    onError: e => toast.apiError(e, 'Could not update status'),
  });

  const assignTableMut = useMutation({
    mutationFn: ({ id, tableId }: { id: string; tableId: string | null }) =>
      api.updateReservation(id, { tableId }),
    onSuccess: updated => {
      invalidate();
      setSelected(updated);
      toast.success('Table updated');
    },
    onError: e => toast.apiError(e, 'Could not assign table'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteReservation(id),
    onSuccess: () => {
      invalidate();
      setFormOpen(false);
      setSelected(null);
      setEditing(null);
      toast.success('Reservation deleted');
    },
    onError: e => toast.apiError(e, 'Could not delete reservation'),
  });

  const defaultDateTime = useMemo(() => {
    const d = new Date();
    d.setHours(d.getHours() + 2, 0, 0, 0);
    return ymdhm(d);
  }, []);

  return (
    <Screen
      title="Reservations"
      subtitle={`${reservations.length} booking${reservations.length === 1 ? '' : 's'}`}
      back
      right={
        <IconButton
          icon={Plus}
          color={colors.white}
          bg={colors.primary}
          label="New reservation"
          onPress={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        />
      }>
      <View style={styles.top}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="Today" selected={dateFilter === 'TODAY'} onPress={() => setDateFilter('TODAY')} />
          <Chip
            label="Tomorrow"
            selected={dateFilter === 'TOMORROW'}
            onPress={() => setDateFilter('TOMORROW')}
          />
          <Chip label="All Dates" selected={dateFilter === 'ALL'} onPress={() => setDateFilter('ALL')} />
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="All" selected={statusFilter === 'ALL'} onPress={() => setStatusFilter('ALL')} />
          {STATUSES.map(st => (
            <Chip
              key={st}
              label={titleCase(st)}
              selected={statusFilter === st}
              color={reservationStatusColor[st]}
              onPress={() => setStatusFilter(st)}
            />
          ))}
        </ScrollView>
      </View>

      {resQuery.isLoading ? (
        <SkeletonList count={5} height={96} />
      ) : (
        <FlatList
          data={reservations}
          keyExtractor={r => r.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={resQuery.isRefetching}
              onRefresh={() => {
                resQuery.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={CalendarClock}
              title="No reservations"
              subtitle="Tap + to book a table for a guest."
            />
          }
          renderItem={({ item, index }) => {
            const color = reservationStatusColor[item.status] ?? colors.slate;
            return (
              <FadeIn index={index}>
                <Card onPress={() => setSelected(item)} style={styles.card}>
                  <Row between>
                    <View style={styles.flex}>
                      <T variant="title">{item.customerName}</T>
                      <T variant="caption">{formatDateTime(item.dateTime)}</T>
                    </View>
                    <Badge label={item.status} color={color} />
                  </Row>
                  <Row gap={spacing.md} style={styles.metaRow}>
                    <Row gap={4}>
                      <Users size={13} color={colors.textMuted} />
                      <T variant="caption">{item.partySize} guests</T>
                    </Row>
                    <Row gap={4}>
                      <Phone size={13} color={colors.textMuted} />
                      <T variant="caption">{item.phone}</T>
                    </Row>
                    {item.table && (
                      <Row gap={4}>
                        <Armchair size={13} color={colors.primary600} />
                        <T variant="caption" color={colors.primary600} style={styles.bold}>
                          {item.table.name}
                        </T>
                      </Row>
                    )}
                  </Row>
                  {item.notes ? (
                    <T variant="caption" numberOfLines={1} style={styles.mtXs}>
                      Note: {item.notes}
                    </T>
                  ) : null}
                </Card>
              </FadeIn>
            );
          }}
        />
      )}

      <Sheet
        visible={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.customerName ?? ''}
        subtitle={selected ? `${formatDateTime(selected.dateTime)} · ${selected.partySize} guests` : ''}>
        {selected && (
          <View style={styles.sheetBody}>
            <View style={styles.section}>
              <T variant="label">Status Workflow</T>
              <Row wrap gap={spacing.sm}>
                {STATUSES.map(st => (
                  <Chip
                    key={st}
                    label={titleCase(st)}
                    selected={selected.status === st}
                    color={reservationStatusColor[st]}
                    onPress={() => statusMut.mutate({ id: selected.id, status: st })}
                  />
                ))}
              </Row>
            </View>

            <View style={styles.section}>
              <T variant="label">Assign Table</T>
              <Row wrap gap={spacing.sm}>
                <Chip
                  label="Unassigned"
                  selected={!selected.tableId}
                  onPress={() => assignTableMut.mutate({ id: selected.id, tableId: null })}
                />
                {tables.map(t => (
                  <Chip
                    key={t.id}
                    label={`${t.name} (${t.capacity}p)`}
                    selected={selected.tableId === t.id}
                    onPress={() => assignTableMut.mutate({ id: selected.id, tableId: t.id })}
                  />
                ))}
              </Row>
            </View>

            <Row gap={spacing.sm}>
              <Button
                title="Edit Details"
                variant="outline"
                style={styles.flex}
                onPress={() => {
                  const target = selected;
                  setSelected(null);
                  setEditing(target);
                  setFormOpen(true);
                }}
              />
              {mgmt && (
                <Button
                  title="Delete"
                  variant="danger"
                  style={styles.flex}
                  onPress={() =>
                    confirm(
                      'Delete reservation',
                      `Delete reservation for ${selected.customerName}?`,
                      () => deleteMut.mutate(selected.id),
                      'Delete',
                    )
                  }
                />
              )}
            </Row>
          </View>
        )}
      </Sheet>

      <FormSheet
        visible={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Reservation' : 'New Reservation'}
        fields={fields}
        initial={
          editing
            ? (editing as unknown as Record<string, unknown>)
            : { partySize: 2, dateTime: defaultDateTime }
        }
        onSubmit={body => saveMut.mutateAsync(body)}
        onDelete={
          editing && mgmt
            ? () =>
                confirm(
                  'Delete reservation',
                  `Delete reservation for ${editing.customerName}?`,
                  () => deleteMut.mutate(editing.id),
                  'Delete',
                )
            : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  mtXs: { marginTop: 4 },
  top: { gap: spacing.sm, paddingBottom: spacing.sm },
  chips: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 100 },
  card: { padding: spacing.md },
  metaRow: { marginTop: spacing.sm, flexWrap: 'wrap' },
  sheetBody: { gap: spacing.lg },
  section: { gap: spacing.sm },
});
