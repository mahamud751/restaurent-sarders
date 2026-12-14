import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { colors, radius, spacing } from '../theme';
import { IconButton, T, prefersReducedMotion } from './ui';

/**
 * Animated bottom sheet (spring in, fade backdrop). On tablets it is rendered as
 * a centered modal card.
 */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  scroll = true,
  maxHeight = 0.9,
  contentStyle,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  maxHeight?: number;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 768;
  const [mounted, setMounted] = useState(visible);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      if (prefersReducedMotion()) {
        anim.setValue(1);
        return;
      }
      Animated.spring(anim, {
        toValue: 1,
        stiffness: 300,
        damping: 28,
        mass: 1,
        useNativeDriver: true,
      }).start();
    } else if (mounted) {
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }).start(() =>
        setMounted(false),
      );
    }
  }, [visible, anim, mounted]);

  if (!mounted) {
    return null;
  }

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [isTablet ? 40 : Dimensions.get('window').height, 0],
  });

  const body = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, contentStyle]}
      showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.flexShrink, contentStyle]}>{children}</View>
  );

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: anim }]}>
          <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <View style={[styles.flex, isTablet ? styles.centerWrap : styles.bottomWrap]} pointerEvents="box-none">
          <Animated.View
            style={[
              styles.sheet,
              isTablet ? styles.tabletSheet : styles.phoneSheet,
              {
                maxHeight: height * maxHeight,
                paddingBottom: isTablet ? spacing.lg : Math.max(insets.bottom, spacing.lg),
                opacity: isTablet ? anim : 1,
                transform: [{ translateY }],
              },
            ]}>
            {!isTablet && <View style={styles.handle} />}
            {(title || subtitle) && (
              <View style={styles.header}>
                <View style={styles.flex}>
                  {title ? <T variant="h3">{title}</T> : null}
                  {subtitle ? <T variant="muted">{subtitle}</T> : null}
                </View>
                <IconButton icon={X} onPress={onClose} size={34} bg={colors.surface2} label="Close" />
              </View>
            )}
            {body}
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  backdrop: { backgroundColor: colors.overlay },
  bottomWrap: { justifyContent: 'flex-end' },
  centerWrap: { justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  sheet: { backgroundColor: colors.surface, overflow: 'hidden' },
  phoneSheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  tabletSheet: { borderRadius: radius.lg, width: '100%', maxWidth: 560 },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginTop: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  content: { paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
