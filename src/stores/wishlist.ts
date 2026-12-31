import { create } from "zustand";
import { persist } from "zustand/middleware";

type WishlistState = {
  slugs: string[];
  ready: boolean;
  toggle: (slug: string) => void;
};

export const useWishlist = create<WishlistState>()(
  persist(
    (set) => ({
      slugs: [],
      ready: false,
      toggle: (slug) =>
        set((state) => ({
          slugs: state.slugs.includes(slug)
            ? state.slugs.filter((s) => s !== slug)
            : [slug, ...state.slugs].slice(0, 100),
        })),
    }),
    {
      name: "kk-wishlist",
      version: 1,
      skipHydration: true,
      partialize: ({ slugs }) => ({ slugs }),
      onRehydrateStorage: () => () => useWishlist.setState({ ready: true }),
    },
  ),
);
