"use client";

import { usePathname } from "next/navigation";
import { WhatsAppIcon } from "@/components/ui/whatsapp";
import { site } from "@/config/site";
import { whatsappLink } from "@/lib/utils";

/** The round chat button. Not on pages that have their own WhatsApp button. */
export function WhatsAppButton({ number }: { number: string }) {
  if (/^\/(product|cart|checkout|order)(\/|$)/.test(usePathname())) return null;
  return (
    <a
      href={whatsappLink(number, `Hello ${site.name}, I have a question.`)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed right-4 bottom-20 z-20 flex size-14 items-center justify-center rounded-full bg-whatsapp text-navy-950 shadow-lg transition hover:scale-110 lg:right-6 lg:bottom-6"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
