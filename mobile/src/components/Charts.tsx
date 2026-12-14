import React, { useEffect, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { alpha, colors, radius, spacing } from '../theme';
import { T, easeOut, prefersReducedMotion } from './ui';

function useMountAnim(deps: unknown[] = [], duration = 700) {
  const v = useRef(new Animated.Value(prefersReducedMotion() ? 1 : 0)).current;
  useEffect(() => {
    if (prefersReducedMotion()) {
      v.setValue(1);
      return;
    }
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration, easing: easeOut, useNativeDriver: false }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return v;
}

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width))];
}

/* ------------------------------------------------------------ Bar chart */

export function BarChart({
  data,
  height = 180,
  color = colors.primary,
  formatValue = (n: number) => String(Math.round(n)),
  highlightMax = true,
}: {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  formatValue?: (n: number) => string;
  highlightMax?: boolean;
}) {
  const anim = useMountAnim([data.length, data.reduce((s, d) => s + d.value, 0)]);
  const max = Math.max(1, ...data.map(d => d.value));
  const maxIdx = data.findIndex(d => d.value === max);
  const labelEvery = Math.ceil(data.length / 8);
  return (
    <View>
      <View style={[styles.barArea, { height }]}>
        {[0.25, 0.5, 0.75, 1].map(f => (
          <View key={f} style={[styles.gridLine, { bottom: height * f }]} />
        ))}
        <T variant="caption" style={styles.maxLabel}>{formatValue(max)}</T>
        {data.map((d, i) => {
          const h = (d.value / max) * (height - 8);
          const isMax = highlightMax && i === maxIdx && d.value > 0;
          return (
            <View key={d.label + i} style={styles.barCol}>
              <Animated.View
                style={[
                  styles.bar,
                  {
                    height: anim.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(h, d.value > 0 ? 3 : 0)] }),
                    backgroundColor: isMax ? color : alpha(color, 0.35),
                  },
                ]}
              />
            </View>
          );
        })}
      </View>
      <View style={styles.barLabels}>
        {data.map((d, i) => (
          <Text key={d.label + i} style={styles.barLabel} numberOfLines={1}>
            {i % labelEvery === 0 ? d.label : ''}
          </Text>
        ))}
      </View>
    </View>
  );
}

/* ----------------------------------------------------------- Area chart */

export function AreaChart({
  data,
  height = 200,
  color = colors.primary,
  formatValue = (n: number) => String(Math.round(n)),
}: {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  formatValue?: (n: number) => string;
}) {
  const [width, onLayout] = useWidth();
  const anim = useMountAnim([data.length, width]);
  const max = Math.max(1, ...data.map(d => d.value));
  const pad = 6;
  const h = height - pad * 2;
  const pts = data.map((d, i) => ({
    x: data.length <= 1 ? width / 2 : (i / (data.length - 1)) * width,
    y: pad + h - (d.value / max) * h,
  }));
  let line = '';
  pts.forEach((p, i) => {
    if (i === 0) {
      line = `M${p.x},${p.y}`;
    } else {
      const prev = pts[i - 1]!;
      const cx = (prev.x + p.x) / 2;
      line += ` C${cx},${prev.y} ${cx},${p.y} ${p.x},${p.y}`;
    }
  });
  const area = pts.length ? `${line} L${pts[pts.length - 1]!.x},${height} L${pts[0]!.x},${height} Z` : '';
  const labelEvery = Math.ceil(data.length / 6);
  return (
    <View>
      <View style={{ height }} onLayout={onLayout}>
        <T variant="caption" style={styles.maxLabel}>{formatValue(max)}</T>
        {width > 0 && (
          <Animated.View
            style={[
              styles.reveal,
              { width: anim.interpolate({ inputRange: [0, 1], outputRange: [0, width] }) },
            ]}>
            <Svg width={width} height={height}>
              <Defs>
                <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={color} stopOpacity={0.28} />
                  <Stop offset="1" stopColor={color} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              {[0.25, 0.5, 0.75].map(f => (
                <Line key={f} x1={0} x2={width} y1={height * f} y2={height * f} stroke={colors.border} strokeDasharray="4 6" />
              ))}
              {area ? <Path d={area} fill="url(#area)" /> : null}
              {line ? <Path d={line} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" /> : null}
            </Svg>
          </Animated.View>
        )}
      </View>
      <View style={styles.barLabels}>
        {data.map((d, i) =>
          i % labelEvery === 0 || i === data.length - 1 ? (
            <Text key={d.label + i} style={styles.areaLabel} numberOfLines={1}>{d.label}</Text>
          ) : null,
        )}
      </View>
    </View>
  );
}

/* ---------------------------------------------------------- Donut chart */

export const CHART_COLORS = [colors.primary, colors.info, colors.success, colors.violet, colors.warning, colors.danger, '#14B8A6', '#EC4899'];

export function DonutChart({
  data,
  size = 160,
  stroke = 22,
  centerLabel,
  centerValue,
}: {
  data: { label: string; value: number; color?: string }[];
  size?: number;
  stroke?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const anim = useMountAnim([data.length]);
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  const rotate = anim.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] });
  return (
    <View style={styles.donutWrap}>
      <Animated.View style={{ width: size, height: size, opacity: anim, transform: [{ rotate }] }}>
        <Svg width={size} height={size}>
          <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surface2} strokeWidth={stroke} fill="none" />
            {data.map((d, i) => {
              const len = (d.value / total) * c;
              const el = (
                <Circle
                  key={d.label + i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={d.color ?? CHART_COLORS[i % CHART_COLORS.length]}
                  strokeWidth={stroke}
                  fill="none"
                  strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
                  strokeDashoffset={-acc}
                />
              );
              acc += len;
              return el;
            })}
          </G>
        </Svg>
      </Animated.View>
      {(centerLabel || centerValue) && (
        <View style={[StyleSheet.absoluteFill, styles.donutCenter]} pointerEvents="none">
          {centerValue ? <T variant="h3">{centerValue}</T> : null}
          {centerLabel ? <T variant="caption">{centerLabel}</T> : null}
        </View>
      )}
    </View>
  );
}

export function Legend({ items }: { items: { label: string; value: string; color: string }[] }) {
  return (
    <View style={styles.legend}>
      {items.map(it => (
        <View key={it.label} style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: it.color }]} />
          <T variant="body" style={styles.flex} numberOfLines={1}>{it.label}</T>
          <T variant="body" style={styles.bold}>{it.value}</T>
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------ Horizontal bars */

export function HBar({ value, max, color = colors.primary }: { value: number; max: number; color?: string }) {
  const anim = useMountAnim([value, max]);
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={styles.hbarTrack}>
      <Animated.View
        style={[
          styles.hbarFill,
          {
            backgroundColor: color,
            width: anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${pct * 100}%`] }),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  barArea: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  maxLabel: { position: 'absolute', top: -2, left: 0, zIndex: 2 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  bar: { width: '100%', maxWidth: 28, borderRadius: 6 },
  barLabels: { flexDirection: 'row', marginTop: 6, gap: 4, justifyContent: 'space-between' },
  barLabel: { flex: 1, fontSize: 10, color: colors.textMuted, textAlign: 'center' },
  areaLabel: { fontSize: 10, color: colors.textMuted },
  reveal: { overflow: 'hidden', height: '100%' },
  donutWrap: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  donutCenter: { alignItems: 'center', justifyContent: 'center' },
  legend: { gap: spacing.sm, flex: 1 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  hbarTrack: { height: 8, borderRadius: radius.full, backgroundColor: colors.surface2, overflow: 'hidden' },
  hbarFill: { height: '100%', borderRadius: radius.full },
});
