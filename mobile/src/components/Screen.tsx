import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft } from 'lucide-react-native';
import { colors, spacing } from '../theme';
import { FadeIn, IconButton, T } from './ui';

export function useIsTablet() {
  const { width } = useWindowDimensions();
  return width >= 768;
}

/** Screen container: background, safe-area top padding, header and page-enter animation. */
export function Screen({
  title,
  subtitle,
  back,
  right,
  children,
  style,
  headerBelow,
}: {
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  headerBelow?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const nav = useNavigation();
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {title !== undefined && (
        <View style={styles.header}>
          {back && (
            <IconButton icon={ArrowLeft} onPress={() => nav.goBack()} label="Back" />
          )}
          <View style={styles.titleWrap}>
            <T variant="h2" numberOfLines={1}>{title}</T>
            {subtitle ? <T variant="muted" numberOfLines={1}>{subtitle}</T> : null}
          </View>
          {right ? <View style={styles.right}>{right}</View> : null}
        </View>
      )}
      {headerBelow}
      <FadeIn style={[styles.flex, style]} from={8}>
        {children}
      </FadeIn>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  titleWrap: { flex: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
