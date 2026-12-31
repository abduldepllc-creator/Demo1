import type { Metadata } from "next";
import { ContactForm } from "@/components/contact/contact-form";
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
    <div className="container-page grid gap-12 pt-10 lg:grid-cols-[1.6fr_1fr]">
      <div>
        <h1 className="text-4xl font-semibold">Contact us</h1>
        <p className="mt-2 mb-8 text-lg text-muted">
          Ask about a product or an order. Include your order number if you have one.
        </p>
        <ContactForm />
      </div>
      <section className="h-fit rounded-2xl bg-surface p-7">
        <h2 className="text-2xl font-semibold">{site.name}</h2>
        <address className="mt-3 space-y-2 not-italic">
          <p>{address ?? `${site.city}, ${site.country}`}</p>
          {phone && (
            <p>
              <a className="link" href={`tel:${phone.replace(/\s/g, "")}`}>
                {phone}
              </a>
            </p>
          )}
          {whatsapp && (
            <p>
              <a className="link" href={whatsappLink(whatsapp, `Hello ${site.name}, I have a question.`)}>
                Chat on WhatsApp
              </a>
            </p>
          )}
          {email && (
            <p>
              <a className="link" href={`mailto:${email}`}>
                {email}
              </a>
            </p>
          )}
        </address>
      </section>
    </div>
  );
}
