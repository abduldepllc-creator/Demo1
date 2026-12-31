/** Fixed facts about the shop. Anything the owner may change often lives in
 *  the store_settings table instead. */
export const site = {
  name: "K&K Traders",
  tagline: "Shop smart. Shop better.",
  description:
    "K&K Traders is an online store in Lahore. Shop home and kitchen, fashion, footwear, beauty, sports and mobile accessories with cash on delivery.",
  city: "Lahore",
  country: "Pakistan",
  url: (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000")
  ).replace(/\/$/, ""),
} as const;

export const PRODUCTS_PER_PAGE = 24;

export const provinces = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu & Kashmir",
] as const;

/** Suggested while typing. Any other town can be entered too. */
export const cities = [
  "Lahore",
  "Karachi",
  "Islamabad",
  "Rawalpindi",
  "Faisalabad",
  "Multan",
  "Gujranwala",
  "Sialkot",
  "Peshawar",
  "Quetta",
  "Hyderabad",
  "Bahawalpur",
  "Sargodha",
  "Sukkur",
  "Abbottabad",
  "Gujrat",
  "Sahiwal",
  "Okara",
  "Kasur",
  "Sheikhupura",
  "Rahim Yar Khan",
  "Jhelum",
  "Mardan",
  "Larkana",
  "Dera Ghazi Khan",
  "Muzaffarabad",
  "Gilgit",
];

export const helpLinks = [
  { href: "/track-order", label: "Track your order" },
  { href: "/info/shipping", label: "Delivery" },
  { href: "/info/returns", label: "Returns and exchanges" },
  { href: "/info/faq", label: "FAQ" },
  { href: "/contact", label: "Contact us" },
];

export const companyLinks = [
  { href: "/info/about", label: "About us" },
  { href: "/info/privacy", label: "Privacy policy" },
  { href: "/info/terms", label: "Terms and conditions" },
];
