import React, { createContext, useContext, useState, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useTheme } from './ThemeContext';
import { Radius, Typography, Shadows } from '../theme';
import * as Haptics from 'expo-haptics';

type ToastType = 'success' | 'error' | 'info';

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const [message, setMessage] = useState('');
  const [type, setType] = useState<ToastType>('info');
  const translateY = useSharedValue(-100);
  const opacity = useSharedValue(0);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = (msg: string, t: ToastType = 'info') => {
    setMessage(msg);
    setType(t);
    
    // Haptic feedback
    if (t === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else if (t === 'error') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    
    translateY.value = withSpring(50, { damping: 15, stiffness: 200 });
    opacity.value = withTiming(1, { duration: 200 });

    timeoutRef.current = setTimeout(() => {
      translateY.value = withTiming(-100, { duration: 300 });
      opacity.value = withTiming(0, { duration: 300 });
    }, 3000);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const getIcon = () => {
    switch (type) {
      case 'success': return 'check-circle';
      case 'error': return 'alert-circle';
      default: return 'info';
    }
  };

  const getColor = () => {
    switch (type) {
      case 'success': return colors.income;
      case 'error': return colors.expense;
      default: return colors.accent;
    }
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <Animated.View style={[
        styles.toastContainer, 
        animatedStyle,
        { backgroundColor: colors.surface, borderColor: getColor() }
      ]}>
        <Feather name={getIcon()} size={20} color={getColor()} style={styles.icon} />
        <Text style={[styles.text, { color: colors.text }]}>{message}</Text>
      </Animated.View>
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radius.full,
    borderWidth: 1,
    ...Shadows.md,
    minWidth: 200,
    maxWidth: '90%',
    zIndex: 9999,
  },
  icon: {
    marginRight: 8,
  },
  text: {
    ...Typography.sm,
    fontWeight: '600',
  },
});
