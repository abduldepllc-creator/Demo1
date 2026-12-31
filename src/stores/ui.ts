import { create } from "zustand";

/** Short-lived interface state. Nothing here is saved. */
export const useUi = create<{
  quickView: string | null;
  setQuickView: (slug: string | null) => void;
  /** True once the preloader is gone, so popups wait for it. */
  loaded: boolean;
  setLoaded: () => void;
}>()((set) => ({
  quickView: null,
  setQuickView: (quickView) => set({ quickView }),
  loaded: false,
  setLoaded: () => set({ loaded: true }),
}));
