export type OSEventMap = {
  'fs:changed': { reason: string; id?: string };
  'window:opened': { windowId: string; appId: string; durationMs: number };
  'window:closed': { windowId: string; appId: string };
  'workspace:switched': { workspaceId: string };
  'notification:push': { title: string; body?: string; level: 'info' | 'success' | 'warning' | 'error' };
  'storage:saved': { bytes: number; engine: 'indexeddb' | 'localstorage' };
  'storage:error': { message: string };
  'tasks:changed': { count: number };
  'events:changed': { count: number };
};

type Listener<T> = (payload: T) => void;

class EventBus {
  private listeners = new Map<keyof OSEventMap, Set<Listener<unknown>>>();

  on<K extends keyof OSEventMap>(event: K, listener: Listener<OSEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<unknown>);
    return () => {
      set?.delete(listener as Listener<unknown>);
    };
  }

  emit<K extends keyof OSEventMap>(event: K, payload: OSEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((fn) => {
      try {
        fn(payload);
      } catch {
        // Isolate subscriber errors so bus stays stable
      }
    });
  }
}

export const eventBus = new EventBus();
