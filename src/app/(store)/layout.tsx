import { CartDrawer } from "@/components/cart/cart-drawer";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { getStoreSettings } from "@/lib/data/catalog";
import { StoreHydrator } from "@/stores/store-hydrator";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const settings = await getStoreSettings();
  return (
    <>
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
      {settings.whatsapp && <WhatsAppButton number={settings.whatsapp} />}
    </>
  );
}
