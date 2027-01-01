import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

interface Props {
  onFinish: () => void;
}

/**
 * Animasi pembuka ultra-ringan menggunakan Animated API bawaan React Native
 * (useNativeDriver: true → 60fps di UI thread, 0 KB dependency tambahan,
 * aman tanpa risiko crash GIF/video decoder di Android lama).
 */
export default function SplashAnimation({ onFinish }: Props) {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const shieldScale = useRef(new Animated.Value(0.86)).current;
  const shieldOpacity = useRef(new Animated.Value(0)).current;
  const bar1Y = useRef(new Animated.Value(22)).current;
  const bar2Y = useRef(new Animated.Value(28)).current;
  const bar3Y = useRef(new Animated.Value(34)).current;
  const bar1Op = useRef(new Animated.Value(0)).current;
  const bar2Op = useRef(new Animated.Value(0)).current;
  const bar3Op = useRef(new Animated.Value(0)).current;
  const titleOp = useRef(new Animated.Value(0)).current;
  const titleY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    const animateBar = (
      translateY: Animated.Value,
      opacity: Animated.Value,
      delay: number
    ) =>
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 280,
          delay,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          delay,
          tension: 120,
          friction: 10,
          useNativeDriver: true,
        }),
      ]);

    const sequence = Animated.sequence([
      Animated.parallel([
        Animated.timing(shieldOpacity, {
          toValue: 1,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(shieldScale, {
          toValue: 1,
          tension: 110,
          friction: 9,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        animateBar(bar1Y, bar1Op, 0),
        animateBar(bar2Y, bar2Op, 90),
        animateBar(bar3Y, bar3Op, 180),
      ]),
      Animated.parallel([
        Animated.timing(titleOp, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(titleY, {
          toValue: 0,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(280),
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 280,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    sequence.start(({ finished }) => {
      if (finished) {
        onFinish();
      }
    });

    return () => sequence.stop();
  }, [
    bar1Op,
    bar1Y,
    bar2Op,
    bar2Y,
    bar3Op,
    bar3Y,
    containerOpacity,
    onFinish,
    shieldOpacity,
    shieldScale,
    titleOp,
    titleY,
  ]);

  return (
    <Animated.View style={[styles.overlay, { opacity: containerOpacity }]}>
      <Animated.View
        style={[
          styles.markWrap,
          { opacity: shieldOpacity, transform: [{ scale: shieldScale }] },
        ]}
      >
        <View style={styles.barsRow}>
          <Animated.View
            style={[
              styles.bar,
              styles.barShort,
              styles.barLight,
              { opacity: bar1Op, transform: [{ translateY: bar1Y }] },
            ]}
          />
          <Animated.View
            style={[
              styles.bar,
              styles.barMid,
              styles.barCyan,
              { opacity: bar2Op, transform: [{ translateY: bar2Y }] },
            ]}
          />
          <Animated.View
            style={[
              styles.bar,
              styles.barTall,
              styles.barBright,
              { opacity: bar3Op, transform: [{ translateY: bar3Y }] },
            ]}
          />
        </View>
        <View style={styles.shieldBase} />
      </Animated.View>

      <Animated.View
        style={{ opacity: titleOp, transform: [{ translateY: titleY }] }}
      >
        <Text style={styles.title}>DailyInThisEconomy</Text>
        <Text style={styles.subtitle}>Offline · Private · Encrypted</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#0B1120',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
  markWrap: {
    width: 96,
    height: 96,
    borderRadius: 26,
    backgroundColor: '#111C33',
    borderWidth: 1,
    borderColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 7,
    height: 44,
  },
  bar: {
    width: 12,
    borderRadius: 4,
  },
  barShort: { height: 18 },
  barMid: { height: 30 },
  barTall: { height: 42 },
  barLight: { backgroundColor: '#F8FAFC' },
  barCyan: { backgroundColor: '#38BDF8' },
  barBright: { backgroundColor: '#7DD3FC' },
  shieldBase: {
    width: 52,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#38BDF8',
    marginTop: 6,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F8FAFC',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    letterSpacing: 0.8,
  },
});
