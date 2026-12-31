import { cacheLife } from "next/cache";
import Link from "next/link";
import { paymentLabels, paymentMethods } from "@/config/payments";
import { companyLinks, helpLinks, site } from "@/config/site";
import { getCategoryTree, getStoreSettings } from "@/lib/data/catalog";
import { SpeedLines } from "@/components/effects/speed-lines";
import { NewsletterForm } from "@/components/ui/newsletter-form";
import { Logo } from "./logo";

async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

function LinkColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-3">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="inline-block py-1.5 text-white/75 transition hover:translate-x-1 hover:text-gold-400"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export async function SiteFooter() {
  const [categories, settings] = await Promise.all([getCategoryTree(), getStoreSettings()]);
  const social = [
    { href: settings.facebookUrl, label: "Facebook" },
    { href: settings.instagramUrl, label: "Instagram" },
    { href: settings.tiktokUrl, label: "TikTok" },
  ].filter((link) => link.href);

  return (
    <footer className="mt-20">
      <div className="relative isolate overflow-hidden bg-orange-500 text-navy-950 [clip-path:polygon(0_0,100%_2.5rem,100%_100%,0_100%)]">
        <div aria-hidden className="k-arm-navy absolute inset-y-0 right-0 -z-10 w-1/2 opacity-15" />
        <div className="container-page grid items-center gap-x-12 gap-y-5 pt-16 pb-12 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold italic sm:text-4xl">Hear about sales first</h2>
            <p className="mt-1 text-lg">One short email when prices drop.</p>
          </div>
          <NewsletterForm dark />
        </div>
      </div>
      <div className="on-navy relative isolate overflow-hidden bg-navy-900 text-white">
        <div aria-hidden className="aurora -z-10" />
        <div className="-z-10">
          <SpeedLines />
        </div>
        <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo className="h-28 w-auto" />
            <address className="mt-5 max-w-xs text-white/75 not-italic">
              {settings.address ?? `${site.city}, ${site.country}`}
              {settings.phone && (
                <a
                  href={`tel:${settings.phone.replace(/\s/g, "")}`}
                  className="block py-1 hover:text-gold-400"
                >
                  {settings.phone}
                </a>
              )}
              {settings.email && (
                <a href={`mailto:${settings.email}`} className="block py-1 hover:text-gold-400">
                  {settings.email}
                </a>
              )}
            </address>
            {social.length > 0 && (
              <ul className="mt-3 flex gap-5">
                {social.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline-offset-4 hover:underline"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <LinkColumn
            title="Shop"
            links={[
              ...categories.slice(0, 8).map((c) => ({ href: `/category/${c.slug}`, label: c.name })),
              { href: "/products", label: "All products" },
            ]}
          />
          <LinkColumn title="Help" links={helpLinks} />
          <LinkColumn title="Company" links={companyLinks} />
        </div>
        <div className="border-t border-white/15">
          <div className="container-page flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5 text-sm text-white/75">
            <p>
              © <CopyrightYear /> {site.name}, {site.city}
            </p>
            <ul aria-label="Ways to pay" className="flex flex-wrap gap-2">
              {paymentMethods
                .filter((method) => settings.payments[method] !== undefined)
                .map((method) => (
                  <li key={method} className="rounded-md bg-white/10 px-3 py-1 font-medium text-white">
                    {paymentLabels[method]}
                  </li>
                ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
