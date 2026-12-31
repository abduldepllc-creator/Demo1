import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronDown } from "lucide-react";
import { PageHero } from "@/components/ui/page-hero";
import { companyLinks, helpLinks } from "@/config/site";
import { getInfoPage, infoSlugs, type InfoSlug } from "@/content/info-pages";
import { getStoreSettings } from "@/lib/data/catalog";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return infoSlugs.map((slug) => ({ slug }));
}

async function load({ params }: Props) {
  const { slug } = await params;
  if (!infoSlugs.includes(slug as InfoSlug)) return null;
  return { slug, ...getInfoPage(slug as InfoSlug, await getStoreSettings()) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await load(props);
  if (!page) return { title: "Page not found", robots: { index: false } };
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: `/info/${page.slug}` },
  };
}

async function InfoContent(props: Props) {
  const page = await load(props);
  if (!page) notFound();
  const links = [...helpLinks, ...companyLinks];
  return (
    <>
      <PageHero title={page.title} text={page.description} crumbs={[{ label: page.title }]} />
      <div className="container-page grid gap-10 lg:grid-cols-[16rem_1fr] lg:gap-16">
        <nav aria-label="Help pages" className="order-last lg:order-first">
          <ul className="lg:sticky lg:top-44">
            {links.map((link) => {
              const active = link.href === `/info/${page.slug}`;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`block border-l-4 px-4 py-2.5 transition ${active ? "border-orange-500 bg-surface font-semibold" : "border-line text-muted hover:border-navy-700 hover:text-navy-700"}`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="max-w-3xl">
          {page.slug === "faq"
            ? page.sections.map((section) => (
                <details key={section.heading} name="faq" className="accordion group border-b border-line">
                  <summary className="flex list-none items-center justify-between gap-4 py-5 text-lg font-semibold hover:text-navy-700">
                    {section.heading}
                    <ChevronDown
                      aria-hidden
                      className="size-5 shrink-0 text-orange-500 transition-transform duration-300 group-open:rotate-180"
                    />
                  </summary>
                  <p className="pb-5 text-lg leading-relaxed">{section.text.join(" ")}</p>
                </details>
              ))
            : page.sections.map((section, index) => (
                <section key={index} className="reveal mb-8">
                  {section.heading && <h2 className="text-2xl font-semibold">{section.heading}</h2>}
                  {section.text.map((text) => (
                    <p key={text} className="mt-2 text-lg leading-relaxed">
                      {text}
                    </p>
                  ))}
                </section>
              ))}
          <p className="mt-10 rounded-2xl bg-surface p-6">
            Still have a question?{" "}
            <Link href="/contact" className="link">
              Contact us
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}

export default function InfoPage(props: Props) {
  return (
    <Suspense fallback={<div className="skeleton m-10 h-96" />}>
      <InfoContent {...props} />
    </Suspense>
  );
}
