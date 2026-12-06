import { DeviceMotion } from 'expo-sensors';
import { useEffect, useRef } from 'react';

/** Smoothed device tilt in radians ({x: pitch, y: roll}), read from a ref inside useFrame. */
export function useTilt(active: boolean) {
  const tilt = useRef({ x: 0, y: 0 });
  useEffect(() => {
    if (!active) return;
    let sub: { remove: () => void } | null = null;
    let cancelled = false;
    void DeviceMotion.isAvailableAsync()
      .then((ok) => {
        if (!ok || cancelled) return;
        DeviceMotion.setUpdateInterval(50);
        sub = DeviceMotion.addListener((e) => {
          const r = e.rotation;
          if (!r) return;
          const clamp = (v: number) => Math.max(-0.6, Math.min(0.6, v));
          tilt.current = { x: clamp((r.beta ?? 0) - 0.6), y: clamp(r.gamma ?? 0) };
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [active]);
  return tilt;
}
