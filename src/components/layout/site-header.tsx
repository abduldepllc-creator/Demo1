import Link from "next/link";
import { getCategoryTree, getStoreSettings } from "@/lib/data/catalog";
import { formatPrice } from "@/lib/utils";
import { AnnouncementBar } from "./announcement-bar";
import { CartButton } from "./cart-button";
import { CategoryMenu } from "./category-menu";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { SearchBox } from "./search-box";
import { WishlistLink } from "./wishlist-link";

export async function SiteHeader() {
  const [categories, settings] = await Promise.all([getCategoryTree(), getStoreSettings()]);
  return (
    <>
      <div className="on-navy bg-navy-900 text-sm text-white">
        <div className="container-page flex min-h-9 items-center justify-between gap-4 py-1.5">
          {settings.announcements.length > 0 ? (
            <AnnouncementBar messages={settings.announcements} />
          ) : (
            <p>
              Cash on delivery.
              {settings.freeShippingThreshold !== null && (
                <> Free delivery from {formatPrice(settings.freeShippingThreshold)}.</>
              )}
            </p>
          )}
          <nav aria-label="Help" className="hidden shrink-0 gap-6 md:flex">
            <Link href="/track-order" className="hover:text-gold-400">
              Track your order
            </Link>
            <Link href="/contact" className="hover:text-gold-400">
              Contact us
            </Link>
          </nav>
        </div>
      </div>
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="container-page flex items-center gap-1 py-2.5 sm:gap-3 lg:gap-8">
          <MobileMenu categories={categories} />
          <Logo className="h-12 w-auto lg:h-16" />
          <div className="ml-auto hidden max-w-2xl flex-1 md:mx-auto md:block">
            <SearchBox id="search-desktop" />
          </div>
          <div className="ml-auto flex md:ml-0">
            <WishlistLink />
            <CartButton />
          </div>
        </div>
        <div className="container-page pb-3 md:hidden">
          <SearchBox id="search-mobile" />
        </div>
        <div className="hidden border-t border-line lg:block">
          <div className="container-page flex h-12 items-center gap-1">
            <CategoryMenu categories={categories} />
            {/* Links that do not fit wrap out of sight; the menu above has them all. */}
            <nav aria-label="Categories" className="flex h-12 flex-1 flex-wrap overflow-hidden">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  href={`/category/${category.slug}`}
                  className="relative flex h-12 items-center px-3.5 text-[0.95rem] font-medium after:absolute after:inset-x-3.5 after:bottom-0 after:h-1 after:origin-left after:-skew-x-[30deg] after:scale-x-0 after:bg-orange-500 after:transition-transform after:duration-300 hover:text-navy-700 hover:after:scale-x-100"
                >
                  {category.name}
                </Link>
              ))}
            </nav>
            <Link
              href="/products?sale=1"
              className="flex h-12 items-center px-3.5 text-[0.95rem] font-semibold text-orange-700 hover:underline"
            >
              Sale
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
