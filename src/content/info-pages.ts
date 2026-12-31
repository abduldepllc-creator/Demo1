import { paymentLabels, paymentMethods } from "@/config/payments";
import { formatPrice } from "@/lib/utils";
import type { StoreSettings } from "@/types";

/**
 * Text of the help and policy pages.
 * REVIEW BEFORE LAUNCH: delivery times, the 7-day period and the legal text are
 * drafts. Change them to what K&K Traders really offers. "7-day exchange" is
 * also mentioned in service-strip.tsx and on the product page.
 */
export type InfoPage = {
  title: string;
  description: string;
  sections: { heading?: string; text: string[] }[];
};

export const infoSlugs = ["about", "shipping", "returns", "faq", "privacy", "terms"] as const;
export type InfoSlug = (typeof infoSlugs)[number];

export function getInfoPage(slug: InfoSlug, settings: StoreSettings): InfoPage {
  const fee = `Delivery costs ${formatPrice(settings.shippingFee)} per order${
    settings.freeShippingThreshold === null
      ? "."
      : ` and is free when your products come to ${formatPrice(settings.freeShippingThreshold)} or more.`
  }`;

  const [min, max] = settings.deliveryDays;
  const days = min === max ? String(max) : `${min} to ${max}`;
  const cod = settings.payments.cod !== undefined;
  const transfers = paymentMethods
    .filter((method) => method !== "cod" && settings.payments[method] !== undefined)
    .map((method) => paymentLabels[method]);
  const transferText = transfers.length
    ? `${cod ? "You can also" : "You"} pay before delivery by ${new Intl.ListFormat("en", { type: "disjunction" }).format(transfers)}. After ordering you see the account to send the money to.`
    : null;

  const pages: Record<InfoSlug, InfoPage> = {
    about: {
      title: "About K&K Traders",
      description: "Who we are and how we work.",
      sections: [
        {
          text: [
            "K&K Traders is an online store based in Lahore. We sell things people use every day: for the home and kitchen, to wear, to play sports with and for your phone.",
            "We show the price, the stock and the delivery fee before you order." + (cod ? " You can pay when the parcel is in your hands." : ""),
          ],
        },
        {
          heading: "Shop smart, shop better",
          text: [
            "Smart means a fair price you can see up front. Better means a product that matches its photo, and someone to talk to when it does not.",
          ],
        },
      ],
    },
    shipping: {
      title: "Delivery",
      description: "Delivery fees, times and areas.",
      sections: [
        { heading: "What it costs", text: [fee] },
        {
          heading: "How long it takes",
          text: [
            `Orders usually arrive in ${days} working days, counted from our confirmation call. Remote areas can take longer.`,
          ],
        },
        {
          heading: "Confirmation call",
          text: [
            "We call the number on your order before we send it. If we cannot reach you, the order waits.",
          ],
        },
      ],
    },
    returns: {
      title: "Returns and exchanges",
      description: "How to exchange or return a product.",
      sections: [
        {
          heading: "7 days to tell us",
          text: [
            "Contact us within 7 days of delivery if a product is faulty, damaged, wrong or the wrong size. It must be unused, with its tags and packaging.",
          ],
        },
        {
          heading: "How it works",
          text: [
            "Send us your order number, what is wrong and a photo. We then arrange an exchange, or a refund if we cannot replace the product.",
            "If the mistake is ours, we pay for delivery both ways. For a change of size or mind, you pay for delivery.",
          ],
        },
        {
          heading: "What cannot be returned",
          text: [
            "For hygiene reasons, opened beauty products and earrings can only be returned if they are faulty.",
          ],
        },
      ],
    },
    faq: {
      title: "Frequently asked questions",
      description: "Answers about ordering, paying and delivery.",
      sections: [
        {
          heading: "Do I need an account?",
          text: ["No. Add products to your cart and fill in your address at checkout."],
        },
        ...(settings.whatsapp
          ? [
              {
                heading: "Can I order on WhatsApp?",
                text: [
                  "Yes. Press “Order on WhatsApp” on a product, in your cart or at checkout. Your order is written for you as a message, so you only press send.",
                ],
              },
            ]
          : []),
        { heading: "How do I pay?", text: [
            ...(cod ? ["In cash, in Pakistani rupees, to the rider when your order arrives."] : []),
            ...(transferText ? [transferText] : []),
          ],
        },
        { heading: "How much is delivery?", text: [fee] },
        {
          heading: "Where is my order?",
          text: [
            "Open “Track your order” and enter your order number with the mobile number you ordered with.",
          ],
        },
        {
          heading: "Can I change or cancel my order?",
          text: [
            "Until we confirm your order you can cancel it yourself on the order page. After that, tell us during the confirmation call or contact us with your order number, and we change it if it has not been sent.",
          ],
        },
        {
          heading: "What if something is wrong with my order?",
          text: ["Contact us within 7 days of delivery. See “Returns and exchanges” for the details."],
        },
      ],
    },
    privacy: {
      title: "Privacy policy",
      description: "What we store about you and why.",
      sections: [
        {
          heading: "What we collect",
          text: [
            "When you order, we store your name, phone number, address, email if you give it, and what you bought. When you write to us, we store your message and contact details.",
          ],
        },
        {
          heading: "How we use it",
          text: [
            "We use it to confirm, deliver and support your order, and to answer you. We share your name, phone number and address with the courier who delivers your parcel. We do not sell your details.",
          ],
        },
        {
          heading: "In your browser",
          text: [
            "Your cart, wishlist, the orders you placed and, if you allow it, your delivery details are saved in your own browser so they are there when you return.",
          ],
        },
        {
          heading: "Sold-out products",
          text: [
            "If you ask us to tell you when a product is back, we store your phone number for that message only.",
          ],
        },
        {
          heading: "Your choices",
          text: ["Contact us to see, correct or delete the details we hold about you."],
        },
      ],
    },
    terms: {
      title: "Terms and conditions",
      description: "The rules for using this store.",
      sections: [
        {
          heading: "Orders",
          text: [
            "An order is final once we confirm it by phone. We may cancel an order if a product turns out to be unavailable, if a price was clearly wrong or if we cannot reach you.",
          ],
        },
        {
          heading: "Prices and payment",
          text: [
            "Prices are in Pakistani rupees. The total at checkout, including delivery, is what you pay.",
          ],
        },
        {
          heading: "Products",
          text: ["We try to show products as they are. Colours can look slightly different on your screen."],
        },
        { heading: "Returns", text: ["Our returns and exchanges page is part of these terms."] },
        { heading: "Law", text: ["These terms follow the laws of Pakistan."] },
      ],
    },
  };
  return pages[slug];
}
