import { Suspense } from "react";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { MobileNav } from "@/components/layout/mobile-nav";
import { BackToTop } from "@/components/effects/back-to-top";
import { LiveUpdates } from "@/components/effects/live-updates";
import { Preloader } from "@/components/effects/preloader";
import { PopupHost } from "@/components/popups/popup-host";
import { QuickView } from "@/components/product/quick-view";
import { getCachedVersion, getPopups, getStoreSettings } from "@/lib/data/catalog";
import { StoreHydrator } from "@/stores/store-hydrator";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [settings, popups, version] = await Promise.all([
    getStoreSettings(),
    getPopups(),
    getCachedVersion(),
  ]);
  return (
    <>
      <Preloader />
      <a
        href="#main"
        className="btn btn-dark sr-only z-50 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <StoreHydrator />
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <CartDrawer settings={settings} />
      <QuickView settings={settings} />
      {/* These read the current address, which is not known while pages are prebuilt. */}
      <Suspense>
        <MobileNav />
        <PopupHost popups={popups} />
        {settings.whatsapp && <WhatsAppButton number={settings.whatsapp} />}
      </Suspense>
      <BackToTop />
      <LiveUpdates version={version} />
    </>
  );
}
