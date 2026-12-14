import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Vibration,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Delete, KeyRound, Lock, Mail, Server, Wifi } from 'lucide-react-native';
import { api } from '../api';
import { Sheet } from '../components/Sheet';
import { Button, FadeIn, GradientFill, Input, Row, Segmented, T } from '../components/ui';
import { useIsTablet } from '../components/Screen';
import { toast } from '../hooks';
import { useAuth } from '../store/auth';
import { alpha, colors, radius, shadow, spacing } from '../theme';
import { apiError } from '../utils/format';

const PIN_LENGTH = 4;

function PinDots({ length, shake }: { length: number; shake: Animated.Value }) {
  return (
    <Animated.View style={[styles.dots, { transform: [{ translateX: shake }] }]}>
      {Array.from({ length: PIN_LENGTH }).map((_, i) => (
        <Dot key={i} filled={i < length} />
      ))}
    </Animated.View>
  );
}

function Dot({ filled }: { filled: boolean }) {
  const s = useRef(new Animated.Value(filled ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(s, { toValue: filled ? 1 : 0, stiffness: 400, damping: 15, useNativeDriver: true }).start();
  }, [filled, s]);
  return (
    <View style={styles.dot}>
      <Animated.View style={[styles.dotFill, { transform: [{ scale: s }], opacity: s }]} />
    </View>
  );
}

function Key({ label, onPress, children }: { label?: string; onPress: () => void; children?: React.ReactNode }) {
  const s = useRef(new Animated.Value(1)).current;
  const bg = useRef(new Animated.Value(0)).current;
  const pressIn = () => {
    Animated.parallel([
      Animated.timing(s, { toValue: 0.9, duration: 90, useNativeDriver: false }),
      Animated.timing(bg, { toValue: 1, duration: 90, useNativeDriver: false }),
    ]).start();
  };
  const pressOut = () => {
    Animated.parallel([
      Animated.spring(s, { toValue: 1, stiffness: 300, damping: 12, useNativeDriver: false }),
      Animated.timing(bg, { toValue: 0, duration: 200, useNativeDriver: false }),
    ]).start();
  };
  return (
    <Pressable onPress={onPress} onPressIn={pressIn} onPressOut={pressOut} accessibilityLabel={label ?? 'key'} style={styles.keyWrap}>
      <Animated.View
        style={[
          styles.key,
          {
            transform: [{ scale: s }],
            backgroundColor: bg.interpolate({ inputRange: [0, 1], outputRange: [colors.surface, colors.primarySoft] }),
          },
        ]}>
        {children ?? <Text style={styles.keyText}>{label}</Text>}
      </Animated.View>
    </Pressable>
  );
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const isTablet = useIsTablet();
  const { setSession, apiUrl, setApiUrl } = useAuth();
  const [mode, setMode] = useState<'pin' | 'email'>('pin');
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverOpen, setServerOpen] = useState(false);
  const [serverInput, setServerInput] = useState(apiUrl);
  const [testing, setTesting] = useState(false);
  const shake = useRef(new Animated.Value(0)).current;

  const doShake = () => {
    Vibration.vibrate(80);
    Animated.sequence(
      [12, -12, 9, -9, 5, -5, 0].map(v =>
        Animated.timing(shake, { toValue: v, duration: 45, useNativeDriver: true }),
      ),
    ).start();
  };

  const submitPin = async (value: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.pinLogin(value);
      await setSession(res.accessToken, res.user);
      toast.success(`Welcome back, ${res.user.name.split(' ')[0]}!`);
    } catch (e) {
      setError(apiError(e, 'Invalid PIN'));
      doShake();
      setTimeout(() => setPin(''), 350);
    } finally {
      setLoading(false);
    }
  };

  const press = (d: string) => {
    if (loading || pin.length >= PIN_LENGTH) {
      return;
    }
    setError(null);
    const next = pin + d;
    setPin(next);
    if (next.length === PIN_LENGTH) {
      submitPin(next);
    }
  };

  const submitEmail = async () => {
    if (!email || !password) {
      setError('Enter email and password');
      doShake();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(email.trim().toLowerCase(), password);
      await setSession(res.accessToken, res.user);
      toast.success(`Welcome back, ${res.user.name.split(' ')[0]}!`);
    } catch (e) {
      setError(apiError(e, 'Invalid credentials'));
      doShake();
    } finally {
      setLoading(false);
    }
  };

  const saveServer = async (test: boolean) => {
    const url = await setApiUrl(serverInput);
    setServerInput(url);
    if (!test) {
      setServerOpen(false);
      toast.success('Server URL saved', url);
      return;
    }
    setTesting(true);
    try {
      const h = await api.health();
      toast.success('Connected', `Server ${h.status}, database ${h.db}`);
      setServerOpen(false);
    } catch (e) {
      toast.error('Connection failed', apiError(e));
    } finally {
      setTesting(false);
    }
  };

  const brand = (
    <View style={[styles.brand, isTablet && styles.brandTablet]}>
      <GradientFill />
      <View style={styles.brandCircle1} />
      <View style={styles.brandCircle2} />
      <FadeIn style={[styles.brandInner, { paddingTop: isTablet ? 0 : insets.top + spacing.lg }]}>
        <View style={styles.logo}>
          <Image source={require('../assets/logo.png')} style={styles.logoImg} resizeMode="cover" />
        </View>
        <Text style={styles.brandTitle}>Sarder&apos;s Kitchen</Text>
        <Text style={styles.brandSub}>Point of Sale</Text>
        {isTablet && (
          <Text style={styles.brandCopy}>
            Take orders, run the kitchen, manage tables and track sales — all in one place.
          </Text>
        )}
      </FadeIn>
    </View>
  );

  return (
    <View style={[styles.root, isTablet && styles.rootTablet]}>
      {brand}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.formWrap, { paddingBottom: insets.bottom + spacing.xl }]}
          keyboardShouldPersistTaps="handled">
          <FadeIn index={2} style={styles.form}>
            <T variant="h1">Sign in</T>
            <T variant="muted" style={styles.subtitle}>
              {mode === 'pin' ? 'Enter your 4-digit staff PIN' : 'Use your email and password'}
            </T>
            <Segmented
              value={mode}
              onChange={m => {
                setMode(m);
                setError(null);
              }}
              options={[
                { value: 'pin', label: 'PIN', icon: KeyRound },
                { value: 'email', label: 'Email', icon: Mail },
              ]}
              style={styles.segment}
            />

            {mode === 'pin' ? (
              <View style={styles.pinArea}>
                <PinDots length={pin.length} shake={shake} />
                <View style={styles.errorBox}>
                  {error ? <T variant="body" color={colors.danger} center>{error}</T> : loading ? <T variant="muted" center>Signing in…</T> : null}
                </View>
                <View style={styles.pad}>
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => (
                    <Key key={d} label={d} onPress={() => press(d)} />
                  ))}
                  <Key label="Clear" onPress={() => setPin('')}>
                    <Text style={styles.keySmall}>Clear</Text>
                  </Key>
                  <Key label="0" onPress={() => press('0')} />
                  <Key label="Delete" onPress={() => setPin(p => p.slice(0, -1))}>
                    <Delete size={24} color={colors.text} />
                  </Key>
                </View>
              </View>
            ) : (
              <Animated.View style={[styles.emailArea, { transform: [{ translateX: shake }] }]}>
                <Input
                  label="Email"
                  icon={Mail}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="you@restaurant.com"
                  autoComplete="email"
                />
                <Input
                  label="Password"
                  icon={Lock}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="••••••••"
                  onSubmitEditing={submitEmail}
                  returnKeyType="go"
                />
                {error ? <T variant="body" color={colors.danger} style={styles.emailErr}>{error}</T> : null}
                <Button title="Sign in" size="lg" onPress={submitEmail} loading={loading} full />
              </Animated.View>
            )}

            <Pressable
              onPress={() => {
                setServerInput(apiUrl);
                setServerOpen(true);
              }}
              style={styles.serverLink}
              accessibilityRole="button">
              <Server size={15} color={colors.textMuted} />
              <T variant="caption" numberOfLines={1} style={styles.flexShrink}>
                Server: {apiUrl}
              </T>
              <T variant="caption" color={colors.primary600} style={styles.bold}>Change</T>
            </Pressable>
          </FadeIn>
        </ScrollView>
      </KeyboardAvoidingView>

      <Sheet
        visible={serverOpen}
        onClose={() => setServerOpen(false)}
        title="Server URL"
        subtitle="Point the app to your POS backend"
        footer={
          <Row>
            <Button title="Save" variant="outline" onPress={() => saveServer(false)} style={styles.flex} />
            <Button title="Test & Save" icon={Wifi} onPress={() => saveServer(true)} loading={testing} style={styles.flex} />
          </Row>
        }>
        <Input
          label="API base URL"
          icon={Server}
          value={serverInput}
          onChangeText={setServerInput}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="http://192.168.1.20:4000/api"
        />
        <T variant="caption">
          Android emulator: http://10.0.2.2:4000/api · iOS simulator: http://localhost:4000/api ·
          Physical device: use your computer's LAN IP, e.g. http://192.168.1.20:4000/api
        </T>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  bold: { fontWeight: '700' },
  root: { flex: 1, backgroundColor: colors.background },
  rootTablet: { flexDirection: 'row' },
  brand: { overflow: 'hidden', paddingBottom: spacing.xxl },
  brandTablet: { width: '42%', justifyContent: 'center', paddingBottom: 0 },
  brandInner: { paddingHorizontal: spacing.xxl, alignItems: 'flex-start' },
  brandCircle1: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(255,255,255,0.12)',
    top: -80,
    right: -60,
  },
  brandCircle2: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.08)',
    bottom: -60,
    left: -40,
  },
  logo: {
    width: 60,
    height: 60,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: colors.sidebar,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    ...shadow.card,
  },
  logoImg: { width: 60, height: 60 },
  brandTitle: { color: colors.white, fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  brandSub: { color: 'rgba(255,255,255,0.85)', fontSize: 16, fontWeight: '600' },
  brandCopy: { color: 'rgba(255,255,255,0.9)', fontSize: 16, marginTop: spacing.xl, lineHeight: 24, maxWidth: 340 },
  formWrap: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl },
  form: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    marginTop: -spacing.xxl,
    ...shadow.card,
  },
  subtitle: { marginTop: 4 },
  segment: { marginTop: spacing.lg, marginBottom: spacing.lg },
  pinArea: { alignItems: 'center' },
  dots: { flexDirection: 'row', gap: spacing.lg, marginVertical: spacing.md },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotFill: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.primary },
  errorBox: { minHeight: 24, justifyContent: 'center', marginBottom: spacing.sm },
  pad: { flexDirection: 'row', flexWrap: 'wrap', width: 276, justifyContent: 'space-between', rowGap: spacing.md },
  keyWrap: { width: 80, height: 64 },
  key: {
    flex: 1,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  keyText: { fontSize: 26, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  keySmall: { fontSize: 14, fontWeight: '700', color: colors.textMuted },
  emailArea: { marginTop: spacing.xs },
  emailErr: { marginBottom: spacing.md },
  serverLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xl,
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: alpha(colors.slate, 0.06),
  },
});
