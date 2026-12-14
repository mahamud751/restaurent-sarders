import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { KeyRound, LogOut, Save, Server, Wifi } from 'lucide-react-native';
import { api } from '../../api';
import { Screen } from '../../components/Screen';
import { Avatar, Badge, Button, Card, Input, Row, T } from '../../components/ui';
import { confirm, toast } from '../../hooks';
import { useAuth } from '../../store/auth';
import { colors, spacing } from '../../theme';
import { titleCase } from '../../utils/format';

export default function ProfileScreen({ hideBack = false }: { hideBack?: boolean }) {
  const { user, setUser, apiUrl, setApiUrl, logout } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [serverInput, setServerInput] = useState(apiUrl);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    setName(user?.name ?? '');
    setPhone(user?.phone ?? '');
  }, [user]);

  const profileMut = useMutation({
    mutationFn: () =>
      api.updateProfile({
        name: name.trim(),
        phone: phone.trim() || undefined,
      }),
    onSuccess: async updated => {
      await setUser(updated);
      toast.success('Profile updated');
    },
    onError: e => toast.apiError(e, 'Could not update profile'),
  });

  const passwordMut = useMutation({
    mutationFn: () => api.changePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password changed');
    },
    onError: e => toast.apiError(e, 'Could not change password'),
  });

  const submitProfile = () => {
    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }
    profileMut.mutate();
  };

  const submitPassword = () => {
    if (!currentPassword || !newPassword) {
      toast.error('Fill in current and new password');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    passwordMut.mutate();
  };

  const saveServer = async () => {
    setTesting(true);
    try {
      const normalized = await setApiUrl(serverInput);
      setServerInput(normalized);
      await api.health();
      toast.success('Connected', normalized);
    } catch (e) {
      toast.apiError(e, 'Server saved, but health check failed');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Screen title="Profile" subtitle={user?.email} back={!hideBack}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {user && (
          <Card>
            <Row gap={spacing.md}>
              <Avatar name={user.name} size={56} />
              <View style={styles.flex}>
                <T variant="h3">{user.name}</T>
                <T variant="muted">{user.email}</T>
                <Row gap={spacing.sm} style={styles.mtXs}>
                  <Badge label={titleCase(user.role)} color={colors.primary} />
                  {user.hasPin && <Badge label="PIN Active" color={colors.success} />}
                </Row>
              </View>
            </Row>
          </Card>
        )}

        <Card>
          <T variant="h3" style={styles.sectionTitle}>
            Edit Profile
          </T>
          <Input label="Full Name *" value={name} onChangeText={setName} placeholder="Your name" />
          <Input
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+1 555-0100"
          />
          <Button
            title="Save Profile"
            icon={Save}
            loading={profileMut.isPending}
            onPress={submitProfile}
          />
        </Card>

        <Card>
          <T variant="h3" style={styles.sectionTitle}>
            Change Password
          </T>
          <Input
            label="Current Password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            autoCapitalize="none"
          />
          <Input
            label="New Password"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoCapitalize="none"
          />
          <Input
            label="Confirm New Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            autoCapitalize="none"
          />
          <Button
            title="Update Password"
            variant="secondary"
            icon={KeyRound}
            loading={passwordMut.isPending}
            onPress={submitPassword}
          />
        </Card>

        <Card>
          <T variant="h3" style={styles.sectionTitle}>
            Server Connection
          </T>
          <Input
            label="API Base URL"
            icon={Server}
            value={serverInput}
            onChangeText={setServerInput}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://10.0.2.2:4000/api"
          />
          <Button
            title="Save & Test Connection"
            variant="outline"
            icon={Wifi}
            loading={testing}
            onPress={saveServer}
          />
        </Card>

        <Button
          title="Sign Out"
          variant="danger"
          icon={LogOut}
          onPress={() =>
            confirm(
              'Sign out',
              'Are you sure you want to sign out?',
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
  mtXs: { marginTop: 6 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 100 },
  sectionTitle: { marginBottom: spacing.md },
});
