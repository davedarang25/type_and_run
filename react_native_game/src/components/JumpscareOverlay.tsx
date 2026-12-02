
import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { C, mono } from '../theme';

/**
 * Jumpscare overlay — ported from flutter_game/lib/ui/widgets/jumpscare_overlay.dart
 * to React Native.
 *
 * The Flutter original shakes, tilts and zooms the plate on a sine wave for the
 * duration, floods the frame with a radial blood gradient, and calls onFinished
 * once the animation completes. Native has no CSS animation, so the same motion
 * is expressed as interpolations of a single Animated.Value driven by
 * Animated.timing with the native driver.
 */

const SCARE = require('../../assets/backrooms/jumpscare.jpg');

export function JumpscareOverlay({
  duration = 3200,
  onFinished,
}: {
  duration?: number;
  onFinished?: () => void;
}) {
  const progress = useRef(new Animated.Value(0)).current;
  const finished = useRef(false);

  const { width, height } = useWindowDimensions();

  useEffect(() => {
    finished.current = false;
    progress.setValue(0);

    const anim = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: Easing.linear,
      useNativeDriver: true,
    });

    anim.start(({ finished: done }) => {
      if (done && !finished.current) {
        finished.current = true;
        onFinished?.();
      }
    });

    return () => anim.stop();
  }, [duration, onFinished, progress]);

  // Camera shake
  const translateX = progress.interpolate({
    inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
    outputRange: [0, -15, 15, -12, 8, 0],
  });

  const translateY = progress.interpolate({
    inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
    outputRange: [0, 10, -12, 8, -5, 0],
  });

  // Rotation
  const rotate = progress.interpolate({
    inputRange: [0, 0.3, 0.6, 1],
    outputRange: ['0deg', '-3deg', '3deg', '0deg'],
  });

  // Zoom
  const scale = progress.interpolate({
    inputRange: [0, 0.2, 0.5, 1],
    outputRange: [1.1, 1.35, 1.5, 1.2],
  });

  // Blood overlay
  const blood = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.32, 0.62, 0.34],
  });

  // Initial white flash
  const flash = progress.interpolate({
    inputRange: [0, 0.08, 0.3, 1],
    outputRange: [0.9, 0.4, 0, 0],
    extrapolate: 'clamp',
  });

  return (
    <View
      style={[
        styles.root,
        {
          width,
          height,
        },
      ]}
      accessibilityRole="alert"
      accessibilityLabel="Caught"
    >
      {/* Centered jumpscare image */}
      <Animated.Image
        source={SCARE}
        resizeMode="contain"
        style={[
          styles.image,
          {
            transform: [
              { translateX: -width * 0.01 },
              { translateX },
              { translateY },
              { rotate },
              { scale },
            ],
          },
        ]}
      />

      {/* Blood overlay */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.blood,
          { opacity: blood },
        ]}
      />

      {/* White flash */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.flash,
          { opacity: flash },
        ]}
      />

      {/* Centered caption */}
      <Text style={styles.caption}>
        FEED TERMINATED
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
    zIndex: 90,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },

  image: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    top: 0,
    left: 0,
  },

  blood: {
    backgroundColor: 'rgba(224,49,63,0.55)',
  },

  flash: {
    backgroundColor: '#ffffff',
  },

  caption: {
    position: 'absolute',
    bottom: 26,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: mono,
    fontSize: 10,
    letterSpacing: 6,
    textTransform: 'uppercase',
    color: 'rgba(232,228,216,0.8)',
    zIndex: 10,
  },
});
