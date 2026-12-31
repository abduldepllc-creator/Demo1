import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Products the visitor looked at, newest first. */
export const useRecent = create<{
  slugs: string[];
  ready: boolean;
  visit: (slug: string) => void;
}>()(
  persist(
    (set) => ({
      slugs: [],
      ready: false,
      visit: (slug) =>
        set((state) => ({ slugs: [slug, ...state.slugs.filter((s) => s !== slug)].slice(0, 13) })),
    }),
    {
      name: "kk-recent",
      version: 1,
      skipHydration: true,
      partialize: ({ slugs }) => ({ slugs }),
      onRehydrateStorage: () => () => useRecent.setState({ ready: true }),
    },
  ),
);
