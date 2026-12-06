import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface QueuedRequest {
  id: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  body?: unknown;
  createdAt: number;
  attempts: number;
}

interface QueueState {
  items: QueuedRequest[];
  enqueue: (r: Omit<QueuedRequest, 'id' | 'createdAt' | 'attempts'>) => void;
  remove: (id: string) => void;
  bump: (id: string) => void;
}

const MAX_ITEMS = 200;

/** Logging requests made while offline. Flushed by `flushQueue` when the network returns. */
export const useOfflineQueue = create<QueueState>()(
  persist(
    (set) => ({
      items: [],
      enqueue: (r) =>
        set((s) => ({
          items: [
            ...s.items,
            { ...r, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: Date.now(), attempts: 0 },
          ].slice(-MAX_ITEMS),
        })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      bump: (id) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, attempts: i.attempts + 1 } : i)) })),
    }),
    { name: 'fitdream.offline-queue', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
