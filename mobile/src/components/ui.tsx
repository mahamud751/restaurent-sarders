import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  GestureResponderEvent,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { LucideIcon } from 'lucide-react-native';
import { alpha, colors, fontSize, gradient, motion, radius, shadow, spacing } from '../theme';
import { initials, titleCase } from '../utils/format';

/* ------------------------------------------------------------------ motion */

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then(v => {
    reduceMotion = v;
  })
  .catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', v => {
  reduceMotion = v;
});
export const prefersReducedMotion = () => reduceMotion;
export const easeOut = Easing.bezier(0.22, 1, 0.36, 1);

/** Fade + 8px rise on mount; `index` staggers children by 40ms. */
export function FadeIn({
  children,
  index = 0,
  style,
  delay = 0,
  from = 8,
  direction = 'up',
}: {
  children: React.ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
  delay?: number;
  from?: number;
  direction?: 'up' | 'right';
}) {
  const v = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) {
      return;
    }
    Animated.timing(v, {
      toValue: 1,
      duration: motion.enter,
      delay: delay + Math.min(index, 12) * motion.stagger,
      easing: easeOut,
      useNativeDriver: true,
    }).start();
  }, [v, index, delay]);
  const offset = v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [direction === 'up' ? { translateY: offset } : { translateX: offset }],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

/** Pressable that scales to 0.97 while pressed. */
export function PressableScale({
  children,
  style,
  scaleTo = 0.97,
  disabled,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
}) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (value: number) =>
    Animated.timing(s, {
      toValue: value,
      duration: motion.press,
      easing: easeOut,
      useNativeDriver: true,
    }).start();
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={(e: GestureResponderEvent) => {
        to(scaleTo);
        rest.onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        to(1);
        rest.onPressOut?.(e);
      }}>
      <Animated.View style={[style, { transform: [{ scale: s }] }, disabled && { opacity: 0.5 }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/** Number that animates ("counts up") whenever the value changes. */
export function AnimatedNumber({
  value,
  format = (n: number) => String(Math.round(n)),
  style,
  duration = 700,
}: {
  value: number;
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
  duration?: number;
}) {
  const [display, setDisplay] = useState(reduceMotion ? value : 0);
  const fromRef = useRef(reduceMotion ? value : 0);
  useEffect(() => {
    if (reduceMotion) {
      setDisplay(value);
      fromRef.current = value;
      return;
    }
    const from = fromRef.current;
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const cur = from + (value - from) * eased;
      setDisplay(cur);
      fromRef.current = cur;
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <Text style={[styles.tabular, style]}>{format(display)}</Text>;
}

/* -------------------------------------------------------------- typography */

type Variant = 'h1' | 'h2' | 'h3' | 'title' | 'body' | 'muted' | 'caption' | 'label';
const variantStyle: Record<Variant, TextStyle> = {
  h1: { fontSize: fontSize.xxl, fontWeight: '800', letterSpacing: -0.6, color: colors.text },
  h2: { fontSize: fontSize.xl, fontWeight: '800', letterSpacing: -0.4, color: colors.text },
  h3: { fontSize: fontSize.lg, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
  title: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  body: { fontSize: fontSize.sm, fontWeight: '500', color: colors.text },
  muted: { fontSize: fontSize.sm, fontWeight: '500', color: colors.textMuted },
  caption: { fontSize: fontSize.xs, fontWeight: '500', color: colors.textMuted },
  label: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
};

export function T({
  variant = 'body',
  style,
  color,
  center,
  ...rest
}: TextProps & { variant?: Variant; color?: string; center?: boolean }) {
  return (
    <Text
      {...rest}
      style={[variantStyle[variant], color ? { color } : null, center && styles.center, style]}
    />
  );
}

/* ---------------------------------------------------------------- surfaces */

export function GradientFill({
  style,
  colorsList = gradient,
  borderRadius = 0,
}: {
  style?: StyleProp<ViewStyle>;
  colorsList?: readonly string[];
  borderRadius?: number;
}) {
  const id = useRef(`g${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <View style={[StyleSheet.absoluteFill, { borderRadius, overflow: 'hidden' }, style]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {colorsList.map((c, i) => (
              <Stop key={c + i} offset={i / Math.max(1, colorsList.length - 1)} stopColor={c} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
}) {
  const content = [styles.card, padded && { padding: spacing.lg }, style];
  if (onPress) {
    return (
      <PressableScale onPress={onPress} style={content} scaleTo={0.98}>
        {children}
      </PressableScale>
    );
  }
  return <View style={content}>{children}</View>;
}

export function Row({
  children,
  style,
  gap = spacing.sm,
  between,
  wrap,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  gap?: number;
  between?: boolean;
  wrap?: boolean;
}) {
  return (
    <View
      style={[
        styles.row,
        { gap },
        between && { justifyContent: 'space-between' },
        wrap && { flexWrap: 'wrap' },
        style,
      ]}>
      {children}
    </View>
  );
}

export const Divider = ({ style }: { style?: StyleProp<ViewStyle> }) => (
  <View style={[styles.divider, style]} />
);

/* ----------------------------------------------------------------- buttons */

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success' | 'dark';

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading,
  disabled,
  style,
  full,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  full?: boolean;
}) {
  const height = size === 'sm' ? 36 : size === 'lg' ? 56 : 46;
  const bg: Record<ButtonVariant, string> = {
    primary: colors.primary,
    secondary: colors.primarySoft,
    outline: colors.surface,
    ghost: 'transparent',
    danger: colors.danger,
    success: colors.success,
    dark: colors.sidebar,
  };
  const fg: Record<ButtonVariant, string> = {
    primary: colors.white,
    secondary: colors.primary600,
    outline: colors.text,
    ghost: colors.primary600,
    danger: colors.white,
    success: colors.white,
    dark: colors.white,
  };
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[
        styles.button,
        {
          height,
          backgroundColor: bg[variant],
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.lg,
        },
        variant === 'outline' && styles.outline,
        variant === 'primary' && shadow.floating,
        full && styles.full,
        style,
      ]}>
      {variant === 'primary' && <GradientFill borderRadius={radius.sm} />}
      {loading ? (
        <ActivityIndicator color={fg[variant]} />
      ) : (
        <>
          {Icon && <Icon size={size === 'sm' ? 16 : 18} color={fg[variant]} />}
          <Text
            style={[
              styles.buttonText,
              { color: fg[variant], fontSize: size === 'lg' ? fontSize.md : fontSize.sm },
            ]}>
            {title}
          </Text>
        </>
      )}
    </PressableScale>
  );
}

export function IconButton({
  icon: Icon,
  onPress,
  color = colors.text,
  bg = colors.surface,
  size = 40,
  style,
  label,
  badge,
}: {
  icon: LucideIcon;
  onPress?: () => void;
  color?: string;
  bg?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
  label?: string;
  badge?: number;
}) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityRole="button"
      hitSlop={6}
      style={[
        styles.iconBtn,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        style,
      ]}>
      <Icon size={size * 0.48} color={color} />
      {!!badge && badge > 0 && (
        <View style={styles.badgeDot}>
          <Text style={styles.badgeDotText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      )}
    </PressableScale>
  );
}

/* ------------------------------------------------------------------ inputs */

export function Input({
  label,
  error,
  icon: Icon,
  style,
  containerStyle,
  right,
  ...rest
}: TextInputProps & {
  label?: string;
  error?: string | null;
  icon?: LucideIcon;
  containerStyle?: StyleProp<ViewStyle>;
  right?: React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.inputWrap, containerStyle]}>
      {label ? <T variant="label" style={styles.inputLabel}>{label}</T> : null}
      <View
        style={[
          styles.input,
          rest.multiline && styles.inputMultiline,
          focused && styles.inputFocused,
          !!error && { borderColor: colors.danger },
        ]}>
        {Icon && <Icon size={18} color={colors.textMuted} />}
        <TextInput
          placeholderTextColor="#94A3B8"
          {...rest}
          onFocus={e => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.inputText, rest.multiline && styles.inputTextMulti, style]}
        />
        {right}
      </View>
      {error ? <T variant="caption" color={colors.danger} style={styles.inputError}>{error}</T> : null}
    </View>
  );
}

export function SwitchRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  return (
    <Row between style={styles.switchRow}>
      <View style={styles.flex}>
        <T variant="title" style={styles.switchLabel}>{label}</T>
        {description ? <T variant="caption">{description}</T> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.white}
      />
    </Row>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
  color = colors.primary,
  count,
  style,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
  color?: string;
  count?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        selected ? { backgroundColor: color, borderColor: color } : null,
        style,
      ]}>
      {icon}
      <Text style={[styles.chipText, selected && { color: colors.white }]}>{label}</Text>
      {count !== undefined && (
        <View style={[styles.chipCount, selected && { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
          <Text style={[styles.chipCountText, selected && { color: colors.white }]}>{count}</Text>
        </View>
      )}
    </PressableScale>
  );
}

/** Horizontal set of single-select chips */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: V; label: string; icon?: LucideIcon }[];
  value: V;
  onChange: (v: V) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.segmented, style]}>
      {options.map(o => {
        const active = o.value === value;
        const Icon = o.icon;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && styles.segmentActive]}>
            {Icon && <Icon size={15} color={active ? colors.primary600 : colors.textMuted} />}
            <Text
              numberOfLines={1}
              style={[styles.segmentText, active && { color: colors.text }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* --------------------------------------------------------------- feedback */

export function Badge({
  label,
  color = colors.slate,
  style,
  solid,
}: {
  label: string;
  color?: string;
  style?: StyleProp<ViewStyle>;
  solid?: boolean;
}) {
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: solid ? color : alpha(color, 0.12) },
        style,
      ]}>
      {!solid && <View style={[styles.badgeBullet, { backgroundColor: color }]} />}
      <Text style={[styles.badgeText, { color: solid ? colors.white : color }]}>
        {titleCase(label)}
      </Text>
    </View>
  );
}

export function Skeleton({
  width = '100%',
  height = 16,
  style,
  r = 8,
}: {
  width?: number | `${number}%`;
  height?: number;
  style?: StyleProp<ViewStyle>;
  r?: number;
}) {
  const v = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <Animated.View
      style={[{ width, height, borderRadius: r, backgroundColor: colors.border, opacity: v }, style]}
    />
  );
}

export function SkeletonList({ count = 6, height = 72 }: { count?: number; height?: number }) {
  return (
    <View style={styles.skeletonList}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} height={height} r={radius.md} />
      ))}
    </View>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  subtitle,
  action,
  style,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <FadeIn style={[styles.empty, style]}>
      <View style={styles.emptyIcon}>
        <Icon size={30} color={colors.primary} />
      </View>
      <T variant="h3" center>{title}</T>
      {subtitle ? <T variant="muted" center style={styles.emptySub}>{subtitle}</T> : null}
      {action ? (
        <Button title={action.label} onPress={action.onPress} size="sm" style={styles.emptyAction} />
      ) : null}
    </FadeIn>
  );
}

export function Avatar({ name, size = 40, color = colors.primary }: { name: string; size?: number; color?: string }) {
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: alpha(color, 0.14) },
      ]}>
      <Text style={[styles.avatarText, { color, fontSize: size * 0.38 }]}>{initials(name || '?')}</Text>
    </View>
  );
}

export function SectionTitle({
  title,
  action,
  style,
}: {
  title: string;
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Row between style={[styles.sectionTitle, style]}>
      <T variant="h3">{title}</T>
      {action ? (
        <Pressable onPress={action.onPress} hitSlop={8}>
          <T variant="body" color={colors.primary600} style={styles.bold}>{action.label}</T>
        </Pressable>
      ) : null}
    </Row>
  );
}

export function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <Row between style={styles.stat}>
      <T variant="muted">{label}</T>
      <T variant="body" style={[styles.bold, styles.tabular]} color={color}>{value}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  bold: { fontWeight: '700' },
  tabular: { fontVariant: ['tabular-nums'], fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.card,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.md },
  button: {
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    overflow: 'visible',
  },
  outline: { borderWidth: 1, borderColor: colors.border },
  full: { alignSelf: 'stretch' },
  buttonText: { fontWeight: '700', letterSpacing: -0.1 },
  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  badgeDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeDotText: { color: colors.white, fontSize: 10, fontWeight: '800' },
  inputWrap: { marginBottom: spacing.md },
  inputLabel: { marginBottom: 6 },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  inputMultiline: { alignItems: 'flex-start', paddingVertical: spacing.sm },
  inputFocused: { borderColor: colors.primary, backgroundColor: colors.white },
  inputText: { flex: 1, fontSize: fontSize.sm, color: colors.text, paddingVertical: 10, fontWeight: '500' },
  inputTextMulti: { minHeight: 70, textAlignVertical: 'top' },
  inputError: { marginTop: 4 },
  switchRow: { paddingVertical: spacing.sm },
  switchLabel: { fontSize: fontSize.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text },
  chipCount: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  chipCountText: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface2,
    borderRadius: radius.sm,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingHorizontal: 6,
  },
  segmentActive: { backgroundColor: colors.surface, ...shadow.card },
  segmentText: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  badgeBullet: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  skeletonList: { gap: spacing.md, padding: spacing.lg },
  empty: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.sm },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  emptySub: { maxWidth: 300 },
  emptyAction: { marginTop: spacing.md },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '800' },
  sectionTitle: { marginBottom: spacing.md, marginTop: spacing.sm },
  stat: { paddingVertical: 6 },
});
