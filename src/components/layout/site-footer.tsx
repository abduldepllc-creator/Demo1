import { cacheLife } from "next/cache";
import Link from "next/link";
import { companyLinks, helpLinks, site } from "@/config/site";
import { getCategoryTree, getStoreSettings } from "@/lib/data/catalog";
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
            <Link href={link.href} className="inline-block py-1.5 text-white/75 hover:text-gold-400">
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
    <footer className="on-navy mt-20 bg-navy-900 text-white">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo className="h-28 w-auto" />
          <address className="mt-5 max-w-xs text-white/75 not-italic">
            {settings.address ?? `${site.city}, ${site.country}`}
            {settings.phone && (
              <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="block py-1 hover:text-gold-400">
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
                  <a href={link.href!} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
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
        <p className="container-page py-5 text-sm text-white/75">
          © <CopyrightYear /> {site.name}, {site.city}
        </p>
      </div>
    </footer>
  );
}
