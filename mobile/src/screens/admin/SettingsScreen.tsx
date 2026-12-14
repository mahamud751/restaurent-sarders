import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react-native';
import { api } from '../../api';
import { Screen } from '../../components/Screen';
import { Button, Card, Input, Row, SkeletonList, T } from '../../components/ui';
import { toast, useSettings } from '../../hooks';
import { spacing } from '../../theme';

export default function SettingsScreen() {
  const qc = useQueryClient();
  const settingsQ = useSettings();

  const [restaurantName, setRestaurantName] = useState('');
  const [tagline, setTagline] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [taxRate, setTaxRate] = useState('0');
  const [serviceChargeRate, setServiceChargeRate] = useState('0');
  const [loyaltyRate, setLoyaltyRate] = useState('1');
  const [receiptFooter, setReceiptFooter] = useState('');

  useEffect(() => {
    const s = settingsQ.data;
    if (!s) {
      return;
    }
    setRestaurantName(s.restaurantName ?? '');
    setTagline(s.tagline ?? '');
    setAddress(s.address ?? '');
    setPhone(s.phone ?? '');
    setEmail(s.email ?? '');
    setCurrency(s.currency ?? 'USD');
    setCurrencySymbol(s.currencySymbol ?? '$');
    setTaxRate(String(s.taxRate ?? 0));
    setServiceChargeRate(String(s.serviceChargeRate ?? 0));
    setLoyaltyRate(String(s.loyaltyRate ?? 1));
    setReceiptFooter(s.receiptFooter ?? '');
  }, [settingsQ.data]);

  const saveMut = useMutation({
    mutationFn: () =>
      api.updateSettings({
        restaurantName: restaurantName.trim(),
        tagline: tagline.trim() || null,
        address: address.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        currency: currency.trim() || 'USD',
        currencySymbol: currencySymbol.trim() || '$',
        taxRate: Number(taxRate) || 0,
        serviceChargeRate: Number(serviceChargeRate) || 0,
        loyaltyRate: Number(loyaltyRate) || 0,
        receiptFooter: receiptFooter.trim() || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Settings saved');
    },
    onError: e => toast.apiError(e, 'Could not save settings'),
  });

  const handleSave = () => {
    if (!restaurantName.trim()) {
      toast.error('Restaurant name is required');
      return;
    }
    saveMut.mutate();
  };

  return (
    <Screen title="Restaurant Settings" subtitle="Business info, taxes & receipts" back>
      {settingsQ.isLoading ? (
        <SkeletonList count={5} height={70} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Card>
            <T variant="h3" style={styles.sectionTitle}>
              Business Profile
            </T>
            <Input
              label="Restaurant Name *"
              value={restaurantName}
              onChangeText={setRestaurantName}
              placeholder="Sarder's Kitchen"
            />
            <Input
              label="Tagline"
              value={tagline}
              onChangeText={setTagline}
              placeholder="Wood-Fired Kitchen & Bar"
            />
            <Input
              label="Address"
              value={address}
              onChangeText={setAddress}
              placeholder="123 Culinary Ave"
            />
            <Row gap={spacing.sm}>
              <Input
                label="Phone"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                containerStyle={styles.flex}
              />
              <Input
                label="Email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                containerStyle={styles.flex}
              />
            </Row>
          </Card>

          <Card>
            <T variant="h3" style={styles.sectionTitle}>
              Currency, Tax & Loyalty
            </T>
            <Row gap={spacing.sm}>
              <Input
                label="Currency Code"
                value={currency}
                onChangeText={setCurrency}
                autoCapitalize="characters"
                placeholder="USD"
                containerStyle={styles.flex}
              />
              <Input
                label="Symbol"
                value={currencySymbol}
                onChangeText={setCurrencySymbol}
                placeholder="$"
                containerStyle={styles.flex}
              />
            </Row>
            <Row gap={spacing.sm}>
              <Input
                label="Tax Rate (%)"
                value={taxRate}
                onChangeText={setTaxRate}
                keyboardType="decimal-pad"
                containerStyle={styles.flex}
              />
              <Input
                label="Service Charge (%)"
                value={serviceChargeRate}
                onChangeText={setServiceChargeRate}
                keyboardType="decimal-pad"
                containerStyle={styles.flex}
              />
            </Row>
            <Input
              label="Loyalty Points / $1 Spent"
              value={loyaltyRate}
              onChangeText={setLoyaltyRate}
              keyboardType="decimal-pad"
              placeholder="1"
            />
          </Card>

          <Card>
            <T variant="h3" style={styles.sectionTitle}>
              Receipt Footer
            </T>
            <Input
              label="Footer Message"
              value={receiptFooter}
              onChangeText={setReceiptFooter}
              placeholder="Thank you for dining with us!"
              multiline
            />
          </Card>

          <Button
            title="Save Settings"
            icon={Save}
            size="lg"
            loading={saveMut.isPending}
            onPress={handleSave}
          />
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 100 },
  sectionTitle: { marginBottom: spacing.md },
});
