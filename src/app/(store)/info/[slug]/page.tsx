import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getInfoPage, infoSlugs, type InfoSlug } from "@/content/info-pages";
import { getStoreSettings } from "@/lib/data/catalog";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return infoSlugs.map((slug) => ({ slug }));
}

async function load({ params }: Props) {
  const { slug } = await params;
  if (!infoSlugs.includes(slug as InfoSlug)) return null;
  return getInfoPage(slug as InfoSlug, await getStoreSettings());
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await load(props);
  if (!page) return { title: "Page not found", robots: { index: false } };
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: `/info/${(await props.params).slug}` },
  };
}

async function InfoContent(props: Props) {
  const page = await load(props);
  if (!page) notFound();
  return (
    <>
      <h1 className="text-4xl font-semibold">{page.title}</h1>
      {page.sections.map((section, index) => (
        <section key={index} className="mt-8">
          {section.heading && <h2 className="text-xl font-semibold">{section.heading}</h2>}
          {section.text.map((text) => (
            <p key={text} className="mt-2 text-lg leading-relaxed">
              {text}
            </p>
          ))}
        </section>
      ))}
      <p className="mt-10 border-t border-line pt-6">
        Still have a question?{" "}
        <Link href="/contact" className="link">
          Contact us
        </Link>
      </p>
    </>
  );
}

export default function InfoPage(props: Props) {
  return (
    <div className="container-page max-w-3xl pt-10">
      <Suspense fallback={<div className="skeleton h-96" />}>
        <InfoContent {...props} />
      </Suspense>
    </div>
  );
}
