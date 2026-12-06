import { useFocusEffect } from 'expo-router';
import { Component, Suspense, lazy, useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { AppState, Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSettings } from '../../store/settings';
import { useTheme } from '../../theme';

export interface SceneProps {
  /** false = render loop paused (off-screen, app backgrounded). */
  active: boolean;
  onReady: () => void;
  /** Free-form numeric input per scene (streak days, progress, ...). */
  value?: number;
}

type SceneName = 'dumbbell' | 'orb' | 'loader' | 'trophy';

// Lazy-loaded: three.js and the GL scene code are only evaluated when a 3D scene first mounts.
const scenes: Record<SceneName, ComponentType<SceneProps>> = {
  dumbbell: lazy(() => import('./scenes/DumbbellScene')),
  orb: lazy(() => import('./scenes/OrbScene')),
  loader: lazy(() => import('./scenes/LoaderScene')),
  trophy: lazy(() => import('./scenes/TrophyScene')),
};

class SilentBoundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** GL failed on this device at least once this session: stay on fallbacks. */
let glBroken = false;

interface Props {
  scene: SceneName;
  fallback: ReactNode;
  style?: StyleProp<ViewStyle>;
  value?: number;
  /** Extra visibility signal from the parent (e.g. scrolled out of view). */
  visible?: boolean;
}

/**
 * Renders a 3D scene with a silent fallback (animated SVG). Falls back when: 3D disabled in
 * settings, reduce-motion on, web, GL init error, or GL not ready within 5 s. The render
 * loop pauses when the screen loses focus, the app is backgrounded, or `visible` is false.
 */
export function Scene3D({ scene, fallback, style, value, visible = true }: Props) {
  const t = useTheme();
  const disable3d = useSettings((s) => s.disable3d);
  const [focused, setFocused] = useState(true);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(glBroken);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (ready || failed) return;
    const id = setTimeout(() => {
      glBroken = true;
      setFailed(true);
    }, 5000);
    return () => clearTimeout(id);
  }, [ready, failed]);

  const use3d = !disable3d && !t.reduceMotion && !failed && Platform.OS !== 'web';
  if (!use3d) return <View style={style}>{fallback}</View>;

  const SceneComp = scenes[scene];
  const fail = () => {
    glBroken = true;
    setFailed(true);
  };
  return (
    <View style={style}>
      {!ready ? <View style={{ position: 'absolute', inset: 0 }}>{fallback}</View> : null}
      <SilentBoundary fallback={fallback} onError={fail}>
        <Suspense fallback={null}>
          <SceneComp active={focused && appActive && visible} onReady={() => setReady(true)} value={value} />
        </Suspense>
      </SilentBoundary>
    </View>
  );
}
