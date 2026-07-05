import { useWebHaptics } from 'web-haptics/react';

type HapticType = 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'warning' | 'selection' | 'soft' | 'rigid';

export function useHaptics() {
  const { trigger } = useWebHaptics();

  return {
    tap: () => trigger('light'),
    medium: () => trigger('medium'),
    heavy: () => trigger('heavy'),
    success: () => trigger('success'),
    error: () => trigger('error'),
    warning: () => trigger('warning'),
    selection: () => trigger('selection'),
    toggle: () => trigger('selection'),
    magic: () => trigger([
      { duration: 15, intensity: 0.4 },
      { delay: 35, duration: 20, intensity: 0.6 },
      { delay: 45, duration: 25, intensity: 0.9 },
    ]),
    themeSwitch: () => trigger([
      { duration: 20, intensity: 0.3 },
      { delay: 40, duration: 35, intensity: 0.7 },
      { delay: 30, duration: 50, intensity: 1 },
    ]),
    custom: (pattern: Parameters<typeof trigger>[0]) => trigger(pattern),
    trigger: (type: HapticType) => trigger(type),
  };
}
