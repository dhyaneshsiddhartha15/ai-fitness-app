import { create } from 'zustand';

/** In-memory UI flags for the current app session (not persisted). */
interface SessionState {
  /** Set right after onboarding so Home can open the physique → plan flow once. */
  startSetup: boolean;
  setStartSetup: (v: boolean) => void;
}

export const useSession = create<SessionState>()((set) => ({
  startSetup: false,
  setStartSetup: (startSetup) => set({ startSetup }),
}));
