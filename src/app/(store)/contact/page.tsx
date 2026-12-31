import type { Metadata } from "next";
import { ContactForm } from "@/components/contact/contact-form";
import { PageHero } from "@/components/ui/page-hero";
import { site } from "@/config/site";
import { getStoreSettings } from "@/lib/data/catalog";
import { whatsappLink } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Questions about a product or an order? Write to K&K Traders in Lahore.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const { address, phone, email, whatsapp } = await getStoreSettings();
  return (
    <>
      <PageHero
        title="Contact us"
        text="Ask about a product or an order. Include your order number if you have one."
        crumbs={[{ label: "Contact us" }]}
      />
      <div className="container-page grid gap-12 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <ContactForm />
        </div>
        <section className="on-navy relative isolate h-fit overflow-hidden rounded-2xl bg-navy-900 p-7 text-white">
          <div aria-hidden className="k-arm absolute top-0 right-0 -z-10 h-full w-1/3 opacity-90" />
          <h2 className="text-2xl font-semibold">{site.name}</h2>
          <address className="mt-3 space-y-2 not-italic">
            <p>{address ?? `${site.city}, ${site.country}`}</p>
            {phone && (
              <p>
                <a
                  className="font-semibold underline-offset-4 hover:underline"
                  href={`tel:${phone.replace(/\s/g, "")}`}
                >
                  {phone}
                </a>
              </p>
            )}
            {whatsapp && (
              <p>
                <a
                  className="font-semibold underline-offset-4 hover:underline"
                  href={whatsappLink(whatsapp, `Hello ${site.name}, I have a question.`)}
                >
                  Chat on WhatsApp
                </a>
              </p>
            )}
            {email && (
              <p>
                <a className="font-semibold underline-offset-4 hover:underline" href={`mailto:${email}`}>
                  {email}
                </a>
              </p>
            )}
          </address>
        </section>
      </div>
    </>
  );
}
