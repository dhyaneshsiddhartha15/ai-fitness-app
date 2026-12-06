import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ThemeMode = 'system' | 'dark' | 'light';
export type Language = 'en' | 'hi';
export type MotionPref = 'system' | 'reduced' | 'full';

interface SettingsState {
  themeMode: ThemeMode;
  language: Language;
  motion: MotionPref;
  /** Device-level 3D opt-out (also set automatically if 3D fails). */
  disable3d: boolean;
  setThemeMode: (m: ThemeMode) => void;
  setLanguage: (l: Language) => void;
  setMotion: (m: MotionPref) => void;
  setDisable3d: (v: boolean) => void;
}

const deviceLanguage = (): Language => (getLocales()[0]?.languageCode === 'hi' ? 'hi' : 'en');

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'dark',
      language: deviceLanguage(),
      motion: 'system',
      disable3d: false,
      setThemeMode: (themeMode) => set({ themeMode }),
      setLanguage: (language) => set({ language }),
      setMotion: (motion) => set({ motion }),
      setDisable3d: (disable3d) => set({ disable3d }),
    }),
    { name: 'fitdream.settings', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
