import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, Search, Users, X } from 'lucide-react-native';
import { api } from '../../api';
import { Field, FormSheet } from '../../components/Form';
import { Screen } from '../../components/Screen';
import {
  Avatar,
  Badge,
  Card,
  Chip,
  EmptyState,
  FadeIn,
  IconButton,
  Input,
  Row,
  SkeletonList,
  T,
} from '../../components/ui';
import { confirm, toast } from '../../hooks';
import { useAuth } from '../../store/auth';
import { colors, spacing } from '../../theme';
import type { Role, User } from '../../types';
import { titleCase } from '../../utils/format';

const ROLES: Role[] = ['ADMIN', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN'];

const ROLE_COLOR: Record<Role, string> = {
  ADMIN: colors.danger,
  MANAGER: colors.violet,
  CASHIER: colors.primary,
  WAITER: colors.info,
  KITCHEN: colors.success,
};

export default function StaffScreen() {
  const qc = useQueryClient();
  const me = useAuth(s => s.user);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const query = useQuery({
    queryKey: ['users', search, roleFilter],
    queryFn: () =>
      api.users({
        search: search.trim() || undefined,
        role: roleFilter === 'ALL' ? undefined : roleFilter,
      }),
  });

  const users = useMemo(() => query.data ?? [], [query.data]);

  const fields = useMemo<Field[]>(() => {
    const allowedRoles = me?.role === 'ADMIN' ? ROLES : ROLES.filter(r => r !== 'ADMIN');
    return [
      { key: 'name', label: 'Full Name', placeholder: 'Alex Rivera', required: true },
      { key: 'email', label: 'Email', type: 'email', placeholder: 'alex@pos.com', required: true },
      {
        key: 'password',
        label: editing ? 'New Password (optional)' : 'Password',
        type: 'password',
        placeholder: editing ? 'Leave blank to keep' : 'Min 6 characters',
        required: !editing,
      },
      {
        key: 'role',
        label: 'Role',
        type: 'select',
        required: true,
        options: allowedRoles.map(r => ({ value: r, label: titleCase(r) })),
      },
      {
        key: 'pin',
        label: editing ? 'New 4-Digit PIN (optional)' : '4-Digit PIN',
        type: 'number',
        placeholder: '1234',
        half: true,
      },
      { key: 'phone', label: 'Phone', type: 'phone', placeholder: '+1 555-0100', half: true },
      { key: 'isActive', label: 'Active Account', type: 'switch' },
    ];
  }, [editing, me?.role]);

  const saveMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => {
      const payload = { ...body };
      if (payload.pin !== undefined && payload.pin !== null && payload.pin !== '') {
        payload.pin = String(payload.pin);
      } else {
        delete payload.pin;
      }
      return editing ? api.updateUser(editing.id, payload) : api.createUser(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(editing ? 'Staff member updated' : 'Staff member created');
      setEditing(null);
    },
    onError: e => toast.apiError(e, 'Could not save staff member'),
  });

  const toggleActiveMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.updateUser(id, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
    onError: e => toast.apiError(e, 'Could not update status'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setOpen(false);
      setEditing(null);
      toast.success('Staff member deactivated');
    },
    onError: e => toast.apiError(e, 'Could not deactivate staff member'),
  });

  return (
    <Screen
      title="Staff"
      subtitle={`${users.length} team members`}
      back
      right={
        <IconButton
          icon={Plus}
          color={colors.white}
          bg={colors.primary}
          label="Add staff"
          onPress={() => {
            setEditing(null);
            setOpen(true);
          }}
        />
      }>
      <View style={styles.top}>
        <Input
          icon={Search}
          value={search}
          onChangeText={setSearch}
          placeholder="Search name or email"
          containerStyle={styles.noMargin}
          right={
            search ? (
              <IconButton icon={X} size={26} bg={colors.surface2} onPress={() => setSearch('')} />
            ) : null
          }
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}>
          <Chip
            label="All Roles"
            selected={roleFilter === 'ALL'}
            onPress={() => setRoleFilter('ALL')}
          />
          {ROLES.map(r => (
            <Chip
              key={r}
              label={titleCase(r)}
              selected={roleFilter === r}
              color={ROLE_COLOR[r]}
              onPress={() => setRoleFilter(r)}
            />
          ))}
        </ScrollView>
      </View>

      {query.isLoading ? (
        <SkeletonList count={6} height={82} />
      ) : (
        <FlatList
          data={users}
          keyExtractor={u => u.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => {
                query.refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={Users}
              title="No staff found"
              subtitle="Add staff members with role and PIN login."
            />
          }
          renderItem={({ item, index }) => {
            const isSelf = item.id === me?.id;
            const roleColor = ROLE_COLOR[item.role] ?? colors.slate;
            return (
              <FadeIn index={index}>
                <Card
                  onPress={() => {
                    setEditing(item);
                    setOpen(true);
                  }}
                  style={[styles.card, !item.isActive && styles.inactive]}>
                  <Row gap={spacing.md}>
                    <Avatar name={item.name} size={46} color={roleColor} />
                    <View style={styles.flex}>
                      <Row gap={6}>
                        <T variant="title" numberOfLines={1}>
                          {item.name}
                        </T>
                        {isSelf && <Badge label="You" color={colors.slate} />}
                      </Row>
                      <T variant="caption" numberOfLines={1}>
                        {item.email}
                      </T>
                      <Row gap={spacing.sm} style={styles.mtXs}>
                        <Badge label={item.role} color={roleColor} />
                        {item.hasPin && (
                          <Row gap={3}>
                            <KeyRound size={12} color={colors.textMuted} />
                            <T variant="caption">PIN set</T>
                          </Row>
                        )}
                      </Row>
                    </View>
                    {!isSelf && (
                      <Switch
                        value={item.isActive}
                        onValueChange={v => toggleActiveMut.mutate({ id: item.id, isActive: v })}
                        trackColor={{ true: colors.primary, false: colors.border }}
                        thumbColor={colors.white}
                      />
                    )}
                  </Row>
                </Card>
              </FadeIn>
            );
          }}
        />
      )}

      <FormSheet
        visible={open}
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.name}` : 'New Staff Member'}
        fields={fields}
        initial={
          editing
            ? ({ ...editing, pin: '' } as unknown as Record<string, unknown>)
            : { role: 'WAITER', isActive: true }
        }
        onSubmit={body => saveMut.mutateAsync(body)}
        onDelete={
          editing && editing.id !== me?.id
            ? () =>
                confirm(
                  'Deactivate staff',
                  `Deactivate ${editing.name}? They will no longer be able to sign in.`,
                  () => deleteMut.mutate(editing.id),
                  'Deactivate',
                )
            : undefined
        }
        deleteLabel="Deactivate"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  noMargin: { marginBottom: 0 },
  mtXs: { marginTop: 4 },
  top: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.sm },
  chips: { gap: spacing.sm, paddingVertical: 2 },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 100 },
  card: { padding: spacing.md },
  inactive: { opacity: 0.6 },
});
