"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Drawer } from "@/components/ui/drawer";
import { helpLinks } from "@/config/site";
import type { CategoryNode } from "@/types";

export function MobileMenu({ categories }: { categories: CategoryNode[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen(true)} className="icon-btn -ml-2.5" aria-label="Open menu">
        <Menu aria-hidden className="size-6" />
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Menu" side="left">
        <nav
          aria-label="Menu"
          className="flex-1 overflow-y-auto px-5 py-3"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          <Link href="/products" className="block py-3 font-semibold">
            All products
          </Link>
          <Link href="/products?sale=1" className="block py-3 font-semibold text-orange-700">
            Sale
          </Link>
          <ul className="border-t border-line">
            {categories.map((category) => (
              <li key={category.id} className="border-b border-line py-1.5">
                <Link href={`/category/${category.slug}`} className="block py-2 font-semibold">
                  {category.name}
                </Link>
                {category.children.length > 0 && (
                  <ul className="flex flex-wrap gap-x-5 pb-1">
                    {category.children.map((child) => (
                      <li key={child.id}>
                        <Link href={`/category/${child.slug}`} className="block py-2 text-muted">
                          {child.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <ul className="py-3">
            {helpLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="block py-2.5 text-muted">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Drawer>
    </div>
  );
}
