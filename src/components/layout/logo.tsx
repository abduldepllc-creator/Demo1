import Image from "next/image";
import Link from "next/link";
import logo from "../../../public/images/brand/logo.webp";
import { site } from "@/config/site";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label={`${site.name}, home`} className="shrink-0">
      <Image src={logo} alt={site.name} sizes="(min-width: 1024px) 128px, 96px" loading="eager" className={className} />
    </Link>
  );
}
