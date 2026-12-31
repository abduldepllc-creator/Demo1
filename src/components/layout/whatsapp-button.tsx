import { MessageCircle } from "lucide-react";
import { site } from "@/config/site";
import { whatsappLink } from "@/lib/utils";

export function WhatsAppButton({ number }: { number: string }) {
  return (
    <a
      href={whatsappLink(number, `Hello ${site.name}, I have a question.`)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed right-4 bottom-20 z-20 flex size-14 items-center justify-center rounded-full bg-success text-white shadow-lg transition hover:scale-110 hover:bg-navy-900 lg:right-6 lg:bottom-6"
    >
      <MessageCircle aria-hidden className="size-7" />
    </a>
  );
}
