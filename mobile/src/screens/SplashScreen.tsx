import React, { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { T, easeOut, prefersReducedMotion } from '../components/ui';
import { colors, radius, shadow, spacing } from '../theme';

export default function SplashScreen() {
  const scale = useRef(new Animated.Value(prefersReducedMotion() ? 1 : 0.82)).current;
  const opacity = useRef(new Animated.Value(prefersReducedMotion() ? 1 : 0)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (prefersReducedMotion()) {
      return;
    }
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 450,
        easing: easeOut,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        stiffness: 220,
        damping: 18,
        useNativeDriver: true,
      }),
    ]).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.07,
          duration: 900,
          easing: easeOut,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: easeOut,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, scale, pulse]);

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.center, { opacity, transform: [{ scale }] }]}>
        <Animated.View style={[styles.logoBox, { transform: [{ scale: pulse }] }]}>
          <Image
            source={require('../assets/logo.png')}
            style={styles.logoImage}
            resizeMode="cover"
          />
        </Animated.View>
        <T variant="h1" style={styles.title}>
          Sarder&apos;s Kitchen
        </T>
        <T variant="muted">Restaurant Point of Sale</T>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  center: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoBox: {
    width: 88,
    height: 88,
    borderRadius: radius.lg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    ...shadow.floating,
  },
  logoImage: {
    width: 88,
    height: 88,
  },
  title: {
    letterSpacing: -0.8,
  },
});
